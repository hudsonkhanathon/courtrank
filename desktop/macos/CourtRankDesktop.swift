import Cocoa
import WebKit

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate {
    var window: NSWindow!
    var webView: WKWebView!
    var coreProcess: Process?
    var serverURL: URL?
    var attachedToExternalServer = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMenu()
        let url = resolveOrStartRustCore()
        self.serverURL = url

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()

        let rect = NSRect(x: 0, y: 0, width: 1360, height: 880)
        window = NSWindow(
            contentRect: rect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "CourtRank"
        window.minSize = NSSize(width: 390, height: 700)
        window.center()
        window.delegate = self

        webView = WKWebView(frame: rect, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.autoresizingMask = [.width, .height]
        window.contentView = webView
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        if let loadURL = url {
            webView.load(URLRequest(url: loadURL))
        } else {
            webView.loadHTMLString(
                "<html><body style='font-family:-apple-system,sans-serif;padding:24px;'><h2>Failed starting CourtRank Rust Core</h2><p>Ensure courtrank-core is executable beside CourtRankDesktop.</p></body></html>",
                baseURL: nil
            )
        }
    }

    private func setupMenu() {
        let mainMenu = NSMenu()

        let appItem = NSMenuItem()
        mainMenu.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(NSMenuItem(title: "Quit CourtRank", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
        appItem.submenu = appMenu

        let editItem = NSMenuItem()
        mainMenu.addItem(editItem)
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(NSMenuItem(title: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x"))
        editMenu.addItem(NSMenuItem(title: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c"))
        editMenu.addItem(NSMenuItem(title: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v"))
        editMenu.addItem(NSMenuItem(title: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a"))
        editItem.submenu = editMenu

        let viewItem = NSMenuItem()
        mainMenu.addItem(viewItem)
        let viewMenu = NSMenu(title: "View")
        let reloadItem = NSMenuItem(title: "Reload", action: #selector(reloadWebView(_:)), keyEquivalent: "r")
        reloadItem.target = self
        viewMenu.addItem(reloadItem)
        viewItem.submenu = viewMenu

        NSApp.mainMenu = mainMenu
    }

    @objc private func reloadWebView(_ sender: Any?) {
        webView?.reload()
    }

    private func probeHealthURL(_ baseURLString: String) -> URL? {
        guard let base = URL(string: baseURLString.trimmingCharacters(in: .whitespacesAndNewlines)),
              let healthURL = URL(string: "/api/health", relativeTo: base) else { return nil }
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 0.4
        config.timeoutIntervalForResource = 0.4
        let session = URLSession(configuration: config)

        let semaphore = DispatchSemaphore(value: 0)
        var ok = false
        let task = session.dataTask(with: healthURL) { data, response, _ in
            if let http = response as? HTTPURLResponse,
               http.statusCode == 200,
               let body = data,
               let obj = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
               (obj["ok"] as? Bool) == true {
                ok = true
            }
            semaphore.signal()
        }
        task.resume()
        _ = semaphore.wait(timeout: .now() + 0.5)
        return ok ? base : nil
    }

    private func checkExistingCentralServer(port: Int = 8765) -> URL? {
        if let devDir = detectProjectDevDir() {
            let urlFile = devDir.appendingPathComponent(".courtrank_live.url")
            if let raw = try? String(contentsOf: urlFile, encoding: .utf8) {
                let candidate = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                if candidate.hasPrefix("http://127.0.0.1:") || candidate.hasPrefix("http://localhost:") {
                    if let valid = probeHealthURL(candidate) {
                        return valid
                    }
                }
            }
        }
        return probeHealthURL("http://127.0.0.1:\(port)")
    }

    private func detectProjectDevDir() -> URL? {
        let fm = FileManager.default
        let bundleParent = Bundle.main.bundleURL.resolvingSymlinksInPath().deletingLastPathComponent()
        let candidates = [bundleParent, URL(fileURLWithPath: fm.currentDirectoryPath)]
        for dir in candidates {
            let hasHtml = fm.fileExists(atPath: dir.appendingPathComponent("index.html").path)
            let hasCss = fm.fileExists(atPath: dir.appendingPathComponent("css/styles.css").path)
            let hasJs = fm.fileExists(atPath: dir.appendingPathComponent("js/app.js").path)
            if hasHtml && hasCss && hasJs {
                return dir
            }
        }
        return nil
    }

    private func findCoreExecutable() -> URL? {
        let fm = FileManager.default
        if let execURL = Bundle.main.executableURL {
            let sibling = execURL.deletingLastPathComponent().appendingPathComponent("courtrank-core")
            if fm.isExecutableFile(atPath: sibling.path) {
                return sibling
            }
        }
        let cwdBin = URL(fileURLWithPath: fm.currentDirectoryPath).appendingPathComponent("bin/courtrank-core")
        if fm.isExecutableFile(atPath: cwdBin.path) {
            return cwdBin
        }
        return nil
    }

    private func spawnRustCore(coreURL: URL, port: Int, devDir: URL?) -> URL? {
        let proc = Process()
        proc.executableURL = coreURL
        var args = ["--port", String(port)]
        if let dir = devDir {
            args.append("--dev-dir")
            args.append(dir.path)
        }
        proc.arguments = args

        let pipe = Pipe()
        proc.standardOutput = pipe
        proc.standardError = FileHandle.standardError

        do {
            try proc.run()
        } catch {
            return nil
        }

        let handle = pipe.fileHandleForReading
        var buffer = Data()
        let deadline = Date().addingTimeInterval(4.0)
        while Date() < deadline {
            let chunk = handle.availableData
            if chunk.isEmpty {
                if !proc.isRunning {
                    break
                }
                Thread.sleep(forTimeInterval: 0.02)
                continue
            }
            buffer.append(chunk)
            if let str = String(data: buffer, encoding: .utf8),
               let line = str.components(separatedBy: .newlines).first(where: { $0.hasPrefix("COURTRANK_READY ") }) {
                let raw = line.replacingOccurrences(of: "COURTRANK_READY ", with: "").trimmingCharacters(in: .whitespacesAndNewlines)
                self.coreProcess = proc
                return URL(string: raw)
            }
        }
        if proc.isRunning {
            proc.terminate()
        }
        return nil
    }

    private func resolveOrStartRustCore() -> URL? {
        if let existing = checkExistingCentralServer(port: 8765) {
            attachedToExternalServer = true
            return existing
        }
        guard let coreURL = findCoreExecutable() else { return nil }
        let devDir = detectProjectDevDir()
        if let fixedURL = spawnRustCore(coreURL: coreURL, port: 8765, devDir: devDir) {
            return fixedURL
        }
        return spawnRustCore(coreURL: coreURL, port: 0, devDir: devDir)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let targetURL = navigationAction.request.url,
           let host = targetURL.host,
           host != "127.0.0.1" && host != "localhost" && (targetURL.scheme == "http" || targetURL.scheme == "https") {
            NSWorkspace.shared.open(targetURL)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.canChooseFiles = true
        panel.beginSheetModal(for: window) { response in
            completionHandler(response == .OK ? panel.urls : nil)
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    func applicationWillTerminate(_ notification: Notification) {
        if !attachedToExternalServer, let proc = coreProcess, proc.isRunning {
            proc.terminate()
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = AppDelegate()
app.delegate = delegate
app.run()
