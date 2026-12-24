// SPDX-License-Identifier: GPL-3.0-only
import Cocoa
import WebKit

final class MotionApp: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var window:NSWindow!
    var web:WKWebView!
    let sensor = BudsSensor()
    var ready=false
    var testing:Bool { CommandLine.arguments.contains("--preview-test") }
    var closing=false
    private let archive = PresetArchive()
    private var archived: PresetArchive.Snapshot?
    private var expected: [Int]?
    private var verifiedAt = 0.0
    private func fromSensor(_ packet:[String:Any]) {
        var result=packet
        if packet["type"] as? String == "device" {
            expected=nil
            archived=nil
            result["backup"]=false
            if let v=packet["ambient"] as? [Int], let build=packet["build"] as? String,
               BudsPoseCodec.canTune(build), let key=sensor.deviceKey,
               sensor.canArchive, packet["coupled"] as? Bool == true,
               packet["both"] as? Bool == true, packet["error"] == nil,
               v.count == 4, v[0]==0 {
                let raw=packet["upRaw"] as? Int
                let dial=BudsPoseCodec.hasThreeAngles(build)
                if dial == (raw != nil) {
                    let current = v + (raw.map { [$0] } ?? [])
                    if let indices=AnglePreset.indices(current) {
                        result["pair"]=indices
                        let first = packet["written"] as? Bool == false ? current : nil
                        if let saved=archive.load(key:key,build:build,first:first),
                           let prior=AnglePreset.indices(saved) {
                            archived=PresetArchive.Snapshot(key:key,build:build,values:saved)
                            result["backup"]=true
                            result["saved"]=prior
                            expected=current
                            verifiedAt=ProcessInfo.processInfo.systemUptime
                        }
                    }
                }
            }
        }
        send(result)
        if CommandLine.arguments.contains("--read-angles"),packet["type"] as? String == "device" {
            web.evaluateJavaScript("JSON.stringify(['readState','currentP','currentY','currentU','backupInfo'].map(id=>document.getElementById(id).textContent))") { value, _ in
                if let summary=value as? String {
                    FileHandle.standardOutput.write(Data((summary + "\n").utf8))
                }
            }
        }
    }

    func applicationDidFinishLaunching(_ note:Notification) {
        let menu=NSMenu()
        let submenu=NSMenu()
        submenu.addItem(withTitle:"关于 Buds Motion", action:#selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent:"")
        submenu.addItem(.separator())
        submenu.addItem(withTitle:"隐藏 Buds Motion", action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        submenu.addItem(withTitle:"退出 Buds Motion", action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        menu.addItem(withTitle:"Buds Motion",action:nil,keyEquivalent:"").submenu=submenu
        let winMenu=NSMenu()
        winMenu.addItem(withTitle:"最小化",action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
        winMenu.addItem(withTitle:"关闭",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        menu.addItem(withTitle:"窗口",action:nil,keyEquivalent:"").submenu=winMenu
        NSApp.mainMenu=menu
        let cfg=WKWebViewConfiguration()
        cfg.userContentController.add(self,name:"motion")
        cfg.preferences.javaScriptCanOpenWindowsAutomatically=false
        cfg.websiteDataStore = .nonPersistent()
        let area=NSScreen.main?.visibleFrame ?? NSRect(x:0,y:0,width:1280,height:900)
        let size=NSSize(width:min(1152,area.width-36),height:min(800,area.height-54))
        let rect=NSRect(origin:.zero,size:size)
        window=NSWindow(contentRect:rect,styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        window.title="Buds Motion"
        window.appearance=NSAppearance(named:.darkAqua)
        window.backgroundColor=NSColor(srgbRed:0.046,green:0.060,blue:0.078,alpha:1)
        window.contentMinSize=NSSize(width:875,height:612)
        window.isReleasedWhenClosed=false
        window.delegate=self
        window.center()
        web=WKWebView(frame:rect,configuration:cfg)
        web.navigationDelegate=self
        web.setValue(false, forKey:"drawsBackground")
        web.allowsBackForwardNavigationGestures=false
        window.contentView=web
        sensor.onData = { [weak self] packet in self?.fromSensor(packet) }
        guard let path=Bundle.main.resourceURL?.appendingPathComponent("ui/index.html") else {exit(3)}
        web.loadFileURL(path, allowingReadAccessTo:path.deletingLastPathComponent())
        if !testing {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps:true)
        }
    }
    func webView(_ view:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        decisionHandler(action.request.url?.isFileURL==true ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready=false
        sensor.stop()
        if !closing {webView.reload()}
    }
    func send(_ packet:[String:Any]){
        guard ready && !closing, let d=try? JSONSerialization.data(withJSONObject:packet),
              let s=String(data:d,encoding:.utf8) else{return}
        web.evaluateJavaScript("window.receiveMotion("+s+")",completionHandler:nil)
    }
    func userContentController(_ c:WKUserContentController,didReceive m:WKScriptMessage){
        guard !closing,m.frameInfo.isMainFrame,m.frameInfo.request.url?.isFileURL==true,
              let obj=m.body as? [String:Any], let cmd=obj["cmd"] as? String else{return}
        let defaults = UserDefaults.standard
        switch cmd {
        case "ready":
            ready=true
            send(["type":"settings","nod":defaults.object(forKey:"nod") as? Double ?? 10.5,"turn":defaults.object(forKey:"turn") as? Double ?? 23,"up":defaults.object(forKey:"up") as? Double ?? 15])
            if CommandLine.arguments.contains("--read-angles") && !testing {
                web.evaluateJavaScript("document.getElementById('sync').click()", completionHandler:nil)
            } else if CommandLine.arguments.contains("--measure") && !testing {
                web.evaluateJavaScript("document.getElementById('connect').click()",completionHandler:nil)
            }
            if CommandLine.arguments.contains("--verify-session") && !testing {
                // Explicit QA launch only. No raw packets or identifiers.
                for seconds in [4,9,14,20,30,40,55,75,100,130,160] {
                    DispatchQueue.main.asyncAfter(deadline:.now()+Double(seconds)) { [weak self] in
                        guard let active = self, !active.closing else { return }
                        active.web.evaluateJavaScript("JSON.stringify(window.appSummary())") { value, _ in
                            if let summary = value as? String {
                                FileHandle.standardOutput.write(Data((summary + "\n").utf8))
                            }
                        }
                    }
                }
            }
            if testing {
                DispatchQueue.main.asyncAfter(deadline:.now()+2) {
                    self.web.evaluateJavaScript("JSON.stringify(window.appSummary())"){value,err in
                        print(value ?? err?.localizedDescription ?? "No UI")
                        self.web.takeSnapshot(with:nil){ image,_ in
                            if let buf=image?.tiffRepresentation, let rep=NSBitmapImageRep(data:buf),
                               let png=rep.representation(using:.png,properties:[:]) {
                                  try? png.write(to:URL(fileURLWithPath:FileManager.default.currentDirectoryPath).appendingPathComponent("preview.png"))
                            }
                            NSApp.terminate(nil)
                        }
                    }
                }
            }
        case "inspect":
            guard !testing else {return}
            expected=nil
            sensor.inspect()
        case "writeAngles", "restoreAngles":
            guard !testing else {return}
            guard let prior=expected,ProcessInfo.processInfo.systemUptime-verifiedAt<120,
                  prior==obj["expected"] as? [Int],
                  let snapshot=archived, snapshot.key==sensor.deviceKey,
                  archive.load(key:snapshot.key,build:snapshot.build)==snapshot.values else {
                return fromSensor(["type":"device","error":"备份缺失、设备变更或读数过期。请重新读取耳机。"])
            }
            let target:[Int]
            if cmd=="restoreAngles" {target=snapshot.values}
            else {
                guard let n=obj["n"] as? Int, let t=obj["t"] as? Int,
                      let pair=AnglePreset.encode(nod:n,turn:t) else {
                    return fromSensor(["type":"device","error":"无效的角度档位。"])
                }
                if prior.count == 5 {
                    guard let u=obj["u"] as? Int,let raw=AnglePreset.liftRaw(u) else {
                        return fromSensor(["type":"device","error":"无效的仰头角度档位。"])
                    }
                    target=pair+[raw]
                } else {
                    guard obj["u"] == nil else {
                        return fromSensor(["type":"device","error":"此版本不支持写入仰头角度。"])
                    }
                    target=pair
                }
            }
            expected=nil
            sensor.writePreset(target,expected:prior)
        case "connect": if !testing {expected=nil;sensor.start()}
        case "stop": sensor.stop()
        case "bluetooth":
            if let u=URL(string:"x-apple.systempreferences:com.apple.BluetoothSettings") { NSWorkspace.shared.open(u) }
        case "save":
            guard !testing,let n=obj["nod"] as? Double, let t=obj["turn"] as? Double,
                  (6...38).contains(n),(10...60).contains(t) else{return}
            defaults.set(n,forKey:"nod");defaults.set(t,forKey:"turn")
            if let u=obj["up"] as? Double,(10...20).contains(u), u.rounded()==u {defaults.set(u,forKey:"up")}
        case "copy":
            guard let text=obj["text"] as? String, text.count<2048 else{return}
            NSPasteboard.general.clearContents()
            let ok=NSPasteboard.general.setString(text,forType:.string)
            send(["type":"copied","ok":ok])
        default:break
        }
    }
    func windowWillClose(_ n:Notification){ closing=true; sensor.stop(); NSApp.terminate(nil) }
    func applicationWillTerminate(_ n:Notification){closing=true;sensor.stop()}
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
}
let app=NSApplication.shared
let delegate=MotionApp()
app.delegate=delegate
app.setActivationPolicy(delegate.testing ? .accessory : .regular)
app.run()
