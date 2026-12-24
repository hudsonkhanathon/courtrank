import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

guard CommandLine.arguments.count >= 2 else {
    fputs("Usage: swift make_volleyball_icon.swift <output-png-path>\n", stderr)
    exit(1)
}

let outputPath = CommandLine.arguments[1]
let size = 1024
let width = size
let height = size

let colorSpace = CGColorSpaceCreateDeviceRGB()
let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue

guard let ctx = CGContext(
    data: nil,
    width: width,
    height: height,
    bitsPerComponent: 8,
    bytesPerRow: width * 4,
    space: colorSpace,
    bitmapInfo: bitmapInfo
) else {
    fputs("Failed to create CGContext\n", stderr)
    exit(1)
}

func rgba(_ hex: UInt32, alpha: CGFloat = 1.0) -> CGColor {
    let r = CGFloat((hex >> 16) & 0xFF) / 255.0
    let g = CGFloat((hex >> 8) & 0xFF) / 255.0
    let b = CGFloat(hex & 0xFF) / 255.0
    return CGColor(colorSpace: colorSpace, components: [r, g, b, alpha])!
}

let charcoal = rgba(0x141518)
let warmWhite = rgba(0xFAF7F2)
let karasunoOrange = rgba(0xEA580C)
let subtleInk = rgba(0x272930)

ctx.setAllowsAntialiasing(true)
ctx.setShouldAntialias(true)
ctx.clear(CGRect(x: 0, y: 0, width: width, height: height))

// App icon rounded-square tile (flat Karasuno charcoal with crisp orange frame)
let tileRect = CGRect(x: 68, y: 68, width: 888, height: 888)
let tilePath = CGPath(roundedRect: tileRect, cornerWidth: 196, cornerHeight: 196, transform: nil)

ctx.saveGState()
ctx.addPath(tilePath)
ctx.setFillColor(charcoal)
ctx.fillPath()

ctx.addPath(tilePath)
ctx.setStrokeColor(karasunoOrange)
ctx.setLineWidth(18)
ctx.strokePath()
ctx.restoreGState()

// Subtle inset court-grid frame inside the dark tile (no gradients)
let innerRect = CGRect(x: 94, y: 94, width: 836, height: 836)
let innerPath = CGPath(roundedRect: innerRect, cornerWidth: 174, cornerHeight: 174, transform: nil)
ctx.saveGState()
ctx.addPath(innerPath)
ctx.setStrokeColor(subtleInk)
ctx.setLineWidth(4)
ctx.strokePath()
ctx.restoreGState()

// Centered volleyball geometry
let cx: CGFloat = 512.0
let cy: CGFloat = 512.0
let rBall: CGFloat = 318.0
let rRim: CGFloat = 365.0

func pt(_ x: CGFloat, _ y: CGFloat, rotatedBy angle: CGFloat) -> CGPoint {
    let c = cos(angle)
    let s = sin(angle)
    return CGPoint(x: cx + x * c - y * s, y: cy + x * s + y * c)
}

// Primary Y-seam curve in local coordinates (starts at origin, curves gently toward 0 deg at radius rRim)
func seamPoint(t: CGFloat, angle: CGFloat) -> CGPoint {
    // Gentle cubic/sine arc in local +X direction
    let localX = t * rRim
    let localY = sin(t * .pi * 0.85) * 44.0
    return pt(localX, localY, rotatedBy: angle)
}

func appendSeam(to path: CGMutablePath, angle: CGFloat, steps: Int = 28) {
    path.move(to: seamPoint(t: 0.0, angle: angle))
    for i in 1...steps {
        let t = CGFloat(i) / CGFloat(steps)
        path.addLine(to: seamPoint(t: t, angle: angle))
    }
}

let ballCircle = CGPath(ellipseIn: CGRect(x: cx - rBall, y: cy - rBall, width: rBall * 2, height: rBall * 2), transform: nil)

ctx.saveGState()
ctx.addPath(ballCircle)
ctx.clip()

// Warm white base for the ball
ctx.setFillColor(warmWhite)
ctx.fill(CGRect(x: cx - rBall, y: cy - rBall, width: rBall * 2, height: rBall * 2))

// 3-fold rotational volleyball panels
let baseOffset: CGFloat = .pi / 6.0 // 30 deg -> Y seams point 30, 150, 270 deg
let twoPiThird: CGFloat = (2.0 * .pi) / 3.0

// Helper that returns points on the divider curve C(u) inside sector 0 (between seam 0 and seam 1 at 120 deg)
// Starts on seam 1 (at fraction u along seam 1) and sweeps smoothly to the outer rim at targetRimAngle.
func dividerCurvePoints(seamFraction u: CGFloat, rimAngle: CGFloat, sectorAngle: CGFloat, steps: Int = 28) -> [CGPoint] {
    let startLocalAngle = twoPiThird
    let startPt = seamPoint(t: u, angle: sectorAngle + startLocalAngle)
    let endPt = pt(rRim, 0.0, rotatedBy: sectorAngle + rimAngle)

    // Mid control point biases the curve parallel to seam 0
    let midRadius = rBall * (0.48 + 0.34 * u)
    let midAngle = sectorAngle + rimAngle * 0.5 + (twoPiThird - rimAngle) * 0.16
    let ctrlPt = CGPoint(x: cx + cos(midAngle) * midRadius, y: cy + sin(midAngle) * midRadius)

    var points: [CGPoint] = []
    points.reserveCapacity(steps + 1)
    for i in 0...steps {
        let t = CGFloat(i) / CGFloat(steps)
        let mt = 1.0 - t
        let x = mt * mt * startPt.x + 2.0 * mt * t * ctrlPt.x + t * t * endPt.x
        let y = mt * mt * startPt.y + 2.0 * mt * t * ctrlPt.y + t * t * endPt.y
        points.append(CGPoint(x: x, y: y))
    }
    return points
}

let bandStrokePaths = CGMutablePath()
let mainSeamPaths = CGMutablePath()

for k in 0..<3 {
    let sectorAngle = baseOffset + CGFloat(k) * twoPiThird

    // Curve 1 (separates Band 0 from Band 1) and Curve 2 (separates Band 1 from Band 2)
    let c1 = dividerCurvePoints(seamFraction: 0.34, rimAngle: 0.66, sectorAngle: sectorAngle) // ~38 deg inside sector
    let c2 = dividerCurvePoints(seamFraction: 0.68, rimAngle: 1.40, sectorAngle: sectorAngle) // ~80 deg inside sector

    // Fill center Band 1 (between c1 and c2) in Karasuno Orange
    let band1 = CGMutablePath()
    band1.move(to: c1[0])
    for p in c1.dropFirst() {
        band1.addLine(to: p)
    }
    // Trace outer rim from rimAngle 0.66 to 1.40 well outside rBall clip
    for i in 1...12 {
        let a = sectorAngle + 0.66 + (1.40 - 0.66) * (CGFloat(i) / 12.0)
        band1.addLine(to: CGPoint(x: cx + cos(a) * rRim, y: cy + sin(a) * rRim))
    }
    for p in c2.reversed() {
        band1.addLine(to: p)
    }
    band1.closeSubpath()

    ctx.setFillColor(karasunoOrange)
    ctx.addPath(band1)
    ctx.fillPath()

    // Collect seam strokes
    bandStrokePaths.move(to: c1[0])
    for p in c1.dropFirst() { bandStrokePaths.addLine(to: p) }
    bandStrokePaths.move(to: c2[0])
    for p in c2.dropFirst() { bandStrokePaths.addLine(to: p) }

    appendSeam(to: mainSeamPaths, angle: sectorAngle)
}

// Draw crisp dark seams inside clipped volleyball
ctx.setLineCap(.round)
ctx.setLineJoin(.round)
ctx.setStrokeColor(charcoal)
ctx.setLineWidth(20)
ctx.addPath(bandStrokePaths)
ctx.strokePath()

ctx.setLineWidth(22)
ctx.addPath(mainSeamPaths)
ctx.strokePath()

ctx.restoreGState()

// Crisp outer ring around the volleyball
ctx.saveGState()
ctx.addPath(ballCircle)
ctx.setStrokeColor(charcoal)
ctx.setLineWidth(24)
ctx.strokePath()
ctx.restoreGState()

guard let cgImage = ctx.makeImage() else {
    fputs("Failed to render CGImage\n", stderr)
    exit(1)
}

let outputURL = URL(fileURLWithPath: outputPath)
guard let destination = CGImageDestinationCreateWithURL(
    outputURL as CFURL,
    UTType.png.identifier as CFString,
    1,
    nil
) else {
    fputs("Failed to create image destination at \(outputPath)\n", stderr)
    exit(1)
}

CGImageDestinationAddImage(destination, cgImage, nil)
if !CGImageDestinationFinalize(destination) {
    fputs("Failed to write PNG image to \(outputPath)\n", stderr)
    exit(1)
}
