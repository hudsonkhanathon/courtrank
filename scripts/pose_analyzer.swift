import Foundation
import AVFoundation
import CoreImage
import CoreGraphics
import Vision

// Native Apple Vision skeletal wireframe analyzer for CourtRank.
// Works offline on macOS arm64 using GPU/ANE, with automatic upscaling + contrast
// enhancement for grainy 144p-480p phone/match videos.
//
// Usage:
//   courtrank-pose --video <path> [--fps 2] [--max-frames 24] [--out <json-path>]
//   courtrank-pose --image <path> [--out <json-path>]

struct JointData: Codable {
    let x: Double // normalized 0..1, top-left origin
    let y: Double // normalized 0..1, top-left origin
    let c: Double // confidence 0..1
}

struct FrameMetrics: Codable {
    let kneeAngleL: Double?
    let kneeAngleR: Double?
    let elbowAngleL: Double?
    let elbowAngleR: Double?
    let shoulderTiltDeg: Double?
    let torsoLeanDeg: Double?
    let stanceWidthRatio: Double?
    let hipHeightNorm: Double?
    let wristHeightVsShoulderL: Double?
    let wristHeightVsShoulderR: Double?
    let symmetryDiffDeg: Double?
}

struct FramePose: Codable {
    let t: Double
    let joints: [String: JointData]
    let peopleCount: Int
    let avgConfidence: Double
    let lowResEnhanced: Bool
    let metrics: FrameMetrics
}

struct VideoPoseOutput: Codable {
    let source: String
    let width: Int
    let height: Int
    let durationSec: Double
    let qualityTier: String
    let lowResEnhanced: Bool
    let sampledFrames: Int
    let detectedFrames: Int
    let frames: [FramePose]
}

let jointMap: [(String, VNHumanBodyPoseObservation.JointName)] = [
    ("nose", .nose),
    ("neck", .neck),
    ("leftShoulder", .leftShoulder),
    ("rightShoulder", .rightShoulder),
    ("leftElbow", .leftElbow),
    ("rightElbow", .rightElbow),
    ("leftWrist", .leftWrist),
    ("rightWrist", .rightWrist),
    ("root", .root),
    ("leftHip", .leftHip),
    ("rightHip", .rightHip),
    ("leftKnee", .leftKnee),
    ("rightKnee", .rightKnee),
    ("leftAnkle", .leftAnkle),
    ("rightAnkle", .rightAnkle),
]

func round3(_ v: Double) -> Double {
    return (v * 1000.0).rounded() / 1000.0
}

func round1(_ v: Double) -> Double {
    return (v * 10.0).rounded() / 10.0
}

func angleDeg(_ a: JointData?, _ b: JointData?, _ c: JointData?) -> Double? {
    guard let a = a, let b = b, let c = c else { return nil }
    if a.c < 0.12 || b.c < 0.12 || c.c < 0.12 { return nil }
    let bax = a.x - b.x
    let bay = a.y - b.y
    let bcx = c.x - b.x
    let bcy = c.y - b.y
    let mag1 = hypot(bax, bay)
    let mag2 = hypot(bcx, bcy)
    if mag1 < 1e-4 || mag2 < 1e-4 { return nil }
    let dot = (bax * bcx + bay * bcy) / (mag1 * mag2)
    let clamped = max(-1.0, min(1.0, dot))
    return round1(acos(clamped) * 180.0 / .pi)
}

func computeMetrics(_ joints: [String: JointData]) -> FrameMetrics {
    let kneeL = angleDeg(joints["leftHip"], joints["leftKnee"], joints["leftAnkle"])
    let kneeR = angleDeg(joints["rightHip"], joints["rightKnee"], joints["rightAnkle"])
    let elbowL = angleDeg(joints["leftShoulder"], joints["leftElbow"], joints["leftWrist"])
    let elbowR = angleDeg(joints["rightShoulder"], joints["rightElbow"], joints["rightWrist"])

    var shoulderTilt: Double? = nil
    if let ls = joints["leftShoulder"], let rs = joints["rightShoulder"], ls.c >= 0.12, rs.c >= 0.12 {
        shoulderTilt = round1(abs(atan2(rs.y - ls.y, rs.x - ls.x) * 180.0 / .pi))
        if let st = shoulderTilt, st > 90.0 { shoulderTilt = round1(180.0 - st) }
    }

    var torsoLean: Double? = nil
    if let neck = joints["neck"], let root = joints["root"], neck.c >= 0.12, root.c >= 0.12 {
        let dx = neck.x - root.x
        let dy = root.y - neck.y // positive upward
        torsoLean = round1(abs(atan2(dx, max(1e-4, dy)) * 180.0 / .pi))
    }

    var stanceRatio: Double? = nil
    if let la = joints["leftAnkle"], let ra = joints["rightAnkle"],
       let lh = joints["leftHip"], let rh = joints["rightHip"],
       la.c >= 0.12, ra.c >= 0.12, lh.c >= 0.12, rh.c >= 0.12 {
        let ankleDist = hypot(ra.x - la.x, ra.y - la.y)
        let hipDist = max(0.02, hypot(rh.x - lh.x, rh.y - lh.y))
        stanceRatio = round3(ankleDist / hipDist)
    }

    let hipH = joints["root"].flatMap { $0.c >= 0.12 ? round3($0.y) : nil }

    var wristVsShL: Double? = nil
    if let lw = joints["leftWrist"], let ls = joints["leftShoulder"], lw.c >= 0.12, ls.c >= 0.12 {
        wristVsShL = round3(ls.y - lw.y) // positive means wrist above shoulder
    }
    var wristVsShR: Double? = nil
    if let rw = joints["rightWrist"], let rs = joints["rightShoulder"], rw.c >= 0.12, rs.c >= 0.12 {
        wristVsShR = round3(rs.y - rw.y)
    }

    var symDiff: Double? = nil
    if let kl = kneeL, let kr = kneeR {
        symDiff = round1(abs(kl - kr))
    }

    return FrameMetrics(
        kneeAngleL: kneeL,
        kneeAngleR: kneeR,
        elbowAngleL: elbowL,
        elbowAngleR: elbowR,
        shoulderTiltDeg: shoulderTilt,
        torsoLeanDeg: torsoLean,
        stanceWidthRatio: stanceRatio,
        hipHeightNorm: hipH,
        wristHeightVsShoulderL: wristVsShL,
        wristHeightVsShoulderR: wristVsShR,
        symmetryDiffDeg: symDiff
    )
}

func enhanceIfLowRes(_ image: CIImage, ciContext: CIContext) -> (CGImage?, Bool) {
    let w = image.extent.width
    var out = image
    var enhanced = false

    if w < 640.0 {
        let scale = max(2.0, min(4.0, 960.0 / max(1.0, w)))
        if let lanczos = CIFilter(name: "CILanczosScaleTransform") {
            lanczos.setValue(out, forKey: kCIInputImageKey)
            lanczos.setValue(scale, forKey: kCIInputScaleKey)
            lanczos.setValue(1.0, forKey: kCIInputAspectRatioKey)
            if let scaled = lanczos.outputImage {
                out = scaled
            }
        }
        if let contrast = CIFilter(name: "CIColorControls") {
            contrast.setValue(out, forKey: kCIInputImageKey)
            contrast.setValue(1.18, forKey: kCIInputContrastKey)
            contrast.setValue(0.02, forKey: kCIInputBrightnessKey)
            contrast.setValue(1.05, forKey: kCIInputSaturationKey)
            if let adjusted = contrast.outputImage {
                out = adjusted
            }
        }
        if let sharpen = CIFilter(name: "CISharpenLuminance") {
            sharpen.setValue(out, forKey: kCIInputImageKey)
            sharpen.setValue(0.55, forKey: kCIInputSharpnessKey)
            if let sharp = sharpen.outputImage {
                out = sharp
            }
        }
        enhanced = true
    }

    var cg = ciContext.createCGImage(out, from: out.extent)
    if cg == nil {
        let soft = CIContext(options: [.useSoftwareRenderer: true])
        cg = soft.createCGImage(out, from: out.extent)
    }
    return (cg, enhanced)
}

func detectPose(cgImage: CGImage, timestamp: Double, lowResEnhanced: Bool) -> FramePose {
    let request = VNDetectHumanBodyPoseRequest()
    let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])

    do {
        try handler.perform([request])
    } catch {
        return FramePose(
            t: round3(timestamp),
            joints: [:],
            peopleCount: 0,
            avgConfidence: 0.0,
            lowResEnhanced: lowResEnhanced,
            metrics: computeMetrics([:])
        )
    }

    guard let observations = request.results, !observations.isEmpty else {
        return FramePose(
            t: round3(timestamp),
            joints: [:],
            peopleCount: 0,
            avgConfidence: 0.0,
            lowResEnhanced: lowResEnhanced,
            metrics: computeMetrics([:])
        )
    }

    // Pick the most prominent/confident athlete in frame (weighted by confidence & visible joints)
    var bestJoints: [String: JointData] = [:]
    var bestScore = -1.0
    var bestAvgConf = 0.0

    for obs in observations {
        guard let recognized = try? obs.recognizedPoints(.all) else { continue }
        var cur: [String: JointData] = [:]
        var confSum = 0.0
        var count = 0
        for (key, vnKey) in jointMap {
            if let p = recognized[vnKey], p.confidence > 0.08 {
                // Vision origin is bottom-left; convert to top-left for HTML5 canvas/UI overlay
                cur[key] = JointData(
                    x: round3(Double(p.location.x)),
                    y: round3(Double(1.0 - p.location.y)),
                    c: round3(Double(p.confidence))
                )
                confSum += Double(p.confidence)
                count += 1
            }
        }
        if count > 0 {
            let avgC = confSum / Double(count)
            let score = Double(count) * avgC
            if score > bestScore {
                bestScore = score
                bestJoints = cur
                bestAvgConf = avgC
            }
        }
    }

    return FramePose(
        t: round3(timestamp),
        joints: bestJoints,
        peopleCount: observations.count,
        avgConfidence: round3(bestAvgConf),
        lowResEnhanced: lowResEnhanced,
        metrics: computeMetrics(bestJoints)
    )
}

func tierLabel(width: Int, height: Int) -> String {
    let minDim = min(width, height)
    if minDim >= 700 || width >= 1200 { return "720p HD" }
    if minDim >= 440 || width >= 800 { return "480p SD" }
    return "144p-240p Grainy"
}

var mode = ""
var inputPath = ""
var outPath = ""
var fps = 2.0
var maxFrames = 24

var idx = 1
let args = CommandLine.arguments
while idx < args.count {
    switch args[idx] {
    case "--video" where idx + 1 < args.count:
        mode = "video"
        inputPath = args[idx + 1]
        idx += 2
    case "--image" where idx + 1 < args.count:
        mode = "image"
        inputPath = args[idx + 1]
        idx += 2
    case "--fps" where idx + 1 < args.count:
        fps = Double(args[idx + 1]) ?? 2.0
        idx += 2
    case "--max-frames" where idx + 1 < args.count:
        maxFrames = max(1, Int(args[idx + 1]) ?? 24)
        idx += 2
    case "--out" where idx + 1 < args.count:
        outPath = args[idx + 1]
        idx += 2
    default:
        idx += 1
    }
}

guard !mode.isEmpty, !inputPath.isEmpty else {
    fputs("Usage: courtrank-pose --video <path> [--fps 2] [--max-frames 24] [--out <file>] | --image <path> [--out <file>]\n", stderr)
    exit(1)
}

let ciContext = CIContext(options: [.useSoftwareRenderer: true])
let inputURL = URL(fileURLWithPath: inputPath)
var output: VideoPoseOutput

if mode == "image" {
    guard let ciImg = CIImage(contentsOf: inputURL) else {
        fputs("Failed loading image: \(inputPath)\n", stderr)
        exit(1)
    }
    let w = Int(ciImg.extent.width)
    let h = Int(ciImg.extent.height)
    let (cgOpt, enhanced) = enhanceIfLowRes(ciImg, ciContext: ciContext)
    guard let cg = cgOpt else {
        fputs("Failed rendering image\n", stderr)
        exit(1)
    }
    let pose = detectPose(cgImage: cg, timestamp: 0.0, lowResEnhanced: enhanced)
    output = VideoPoseOutput(
        source: inputURL.lastPathComponent,
        width: w,
        height: h,
        durationSec: 0.0,
        qualityTier: tierLabel(width: w, height: h),
        lowResEnhanced: enhanced,
        sampledFrames: 1,
        detectedFrames: pose.joints.isEmpty ? 0 : 1,
        frames: [pose]
    )
} else {
    let asset = AVAsset(url: inputURL)
    let durationSec = CMTimeGetSeconds(asset.duration)
    let track = asset.tracks(withMediaType: .video).first
    let natSize = track?.naturalSize ?? CGSize(width: 0, height: 0)
    let w = Int(abs(natSize.width))
    let h = Int(abs(natSize.height))

    let gen = AVAssetImageGenerator(asset: asset)
    gen.appliesPreferredTrackTransform = true
    gen.requestedTimeToleranceBefore = CMTime(seconds: 0.15, preferredTimescale: 600)
    gen.requestedTimeToleranceAfter = CMTime(seconds: 0.15, preferredTimescale: 600)

    let totalTarget = durationSec > 0
        ? min(maxFrames, max(1, Int((durationSec * fps).rounded())))
        : 1
    let step = durationSec > 0 ? durationSec / Double(totalTarget) : 0.0

    var frames: [FramePose] = []
    var anyEnhanced = false
    var detected = 0

    for i in 0..<totalTarget {
        let t = durationSec > 0 ? min(durationSec - 0.05, Double(i) * step) : 0.0
        let cmTime = CMTime(seconds: max(0.0, t), preferredTimescale: 600)
        if let rawCG = try? gen.copyCGImage(at: cmTime, actualTime: nil) {
            let ciImg = CIImage(cgImage: rawCG)
            let (procCG, enhanced) = enhanceIfLowRes(ciImg, ciContext: ciContext)
            if enhanced { anyEnhanced = true }
            if let finalCG = procCG {
                let pose = detectPose(cgImage: finalCG, timestamp: t, lowResEnhanced: enhanced)
                if !pose.joints.isEmpty { detected += 1 }
                frames.append(pose)
            }
        }
    }

    output = VideoPoseOutput(
        source: inputURL.lastPathComponent,
        width: w,
        height: h,
        durationSec: round1(max(0.0, durationSec)),
        qualityTier: tierLabel(width: w, height: h),
        lowResEnhanced: anyEnhanced,
        sampledFrames: frames.count,
        detectedFrames: detected,
        frames: frames
    )
}

let encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
let jsonData = try encoder.encode(output)
if !outPath.isEmpty {
    try jsonData.write(to: URL(fileURLWithPath: outPath))
} else {
    FileHandle.standardOutput.write(jsonData)
    FileHandle.standardOutput.write(Data("\n".utf8))
}
