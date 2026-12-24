// SPDX-License-Identifier: GPL-3.0-only
import Foundation
import IOBluetooth

/// One response from a physical side. Bit zero is 0 for R, 1 for L.
struct AngleSide: Equatable {
    let role: Int
    let raw: Int
    let ambient: [Int]
    let status: [Int]
    var primary: Bool { role < 2 }
}

/// SM-R190 GEARMANAGER framing. Subscription commands are separate from settings.
struct BudsPoseCodec {
    enum Command: UInt8 { case subscribe = 0, unsubscribe = 1, keepAlive = 4 }
    enum Sample: Equatable {
        case pose([Int], Int)
        case wear(Int, Int)
        case build(UInt8, String)
        case coupled(Bool)
        case extended(Bool, [Int])
        case invalid(String)
        case liftReport([Int])
        case profile(AngleSide)
    }

    private var buffer: [UInt8] = []

    private static func checksum(_ bytes: ArraySlice<UInt8>) -> UInt16 {
        var crc: UInt16 = 0
        for byte in bytes {
            crc ^= UInt16(byte) << 8
            for _ in 0..<8 {
                crc = (crc & 0x8000 == 0) ? crc << 1 : (crc << 1) ^ 0x1021
            }
        }
        return crc
    }

    private static func request(_ body: [UInt8]) -> [UInt8] {
        let crc = checksum(body[...])
        return [0xfd, UInt8(body.count + 2), 0] + body +
            [UInt8(truncatingIfNeeded: crc), UInt8(crc >> 8), 0xdd]
    }

    static func packet(_ command: Command) -> [UInt8] { request([0xc3, command.rawValue]) }
    static var queryBuild: [UInt8] { request([0x28]) }
    private static let reportTag = Array("LQ19".utf8)
    private static let syncTag = Array("LQ20".utf8)
    private static let dialTag = Array("LQ21".utf8)
    static func queryLift(_ status: BudsSnapshot) -> [UInt8]? {
        guard status.both, status.coupled else { return nil }
        switch status.build {
        case "LIFT7419": return request([0x28] + reportTag)
        case "LIFT7420": return request([0x28] + syncTag)
        case "LIFT7421", "TONE7422", "WALK7423", "STEP7424": return request([0x28] + dialTag)
        default: return nil
        }
    }

    static func hasThreeAngles(_ build: String?) -> Bool {
        build == "LIFT7421" || build == "TONE7422" || build == "WALK7423" || build == "STEP7424"
    }

    static func canTune(_ build: String?) -> Bool {
        build == "TUNE7412" || build == "LIFT7418" || build == "LIFT7419" || build == "LIFT7420" || hasThreeAngles(build)
    }

    /// GalaxyBudsClient's CustomizeAmbientEncoder uses four separate bytes.
    /// Only allow a matching, coupled adjustable pair with customization already off.
    static func preset(_ values: [Int], expected: [Int], current: BudsSnapshot) -> [UInt8]? {
        guard canTune(current.build), current.coupled, current.both,
              current.ambient == Array(expected.prefix(4)), expected.first == 0, values.first == 0,
              [expected, values].allSatisfy({ $0.prefix(4).allSatisfy((0...4).contains) })
        else { return nil }
        if hasThreeAngles(current.build) {
            guard expected.count == 5, values.count == 5, current.upRaw == expected[4],
                  AnglePreset.liftIndex(expected[4]) != nil,
                  let up = AnglePreset.liftIndex(values[4]), AnglePreset.liftRaw(up) == values[4],
                  AnglePreset.decode(Array(values.prefix(4))) != nil else { return nil }
            let body: [UInt8] = [0x82] + values.prefix(4).map(UInt8.init)
            return request(body + [85,33,UInt8(expected[4]),UInt8(160 + up)])
        }
        guard expected.count == 4, values.count == 4, current.upRaw == nil else { return nil }
        return request([0x82] + values.map(UInt8.init))
    }

    /// A callback may contain a partial packet or several adjacent packets.
    mutating func feed(_ bytes: [UInt8]) -> [Sample] {
        buffer.append(contentsOf: bytes)
        var events: [Sample] = []
        var i = 0
        while i < buffer.count {
            guard buffer[i] == 0xfd else { i += 1; continue }
            guard i + 3 <= buffer.count else { break }
            let length = 4 + Int(buffer[i + 1]) + (Int(buffer[i + 2] & 3) << 8)
            guard length >= 7 else { i += 1; continue }
            let end = i + length
            guard end <= buffer.count else { break }
            guard buffer[end - 1] == 0xdd else { i += 1; continue }
            defer { i = end }
            let expected = UInt16(buffer[end - 3]) | (UInt16(buffer[end - 2]) << 8)
            guard buffer[i + 2] & 0x20 == 0,
                  Self.checksum(buffer[(i + 3)..<(end - 3)]) == expected else { continue }
            let id = buffer[i + 3]
            switch id {
            case 0xc2:
                guard length == 17, buffer[i + 4] == 0x20, buffer[i + 13] < 2 else { continue }
                var q: [Int] = []
                for offset in stride(from: i + 5, through: i + 11, by: 2) {
                    let bits = UInt16(buffer[offset]) | (UInt16(buffer[offset + 1]) << 8)
                    q.append(Int(Int16(bitPattern: bits)))
                }
                let norm = q.reduce(0) { $0 + $1 * $1 }
                guard norm > 80_000_000, norm < 120_000_000 else { continue }
                events.append(.pose(q, Int(buffer[i + 13])))
            case 0x28:
                let p = Array(buffer[(i + 4)..<(end - 3)])
                let adjustable = p.count == 28 && p.starts(with: Self.dialTag)
                let sync = adjustable || (p.count == 24 && p.starts(with: Self.syncTag))
                if sync || (p.count == 20 && p.starts(with: Self.reportTag)) {
                    let v = p.dropFirst(4).prefix(sync ? 20 : 16).map(Int.init)
                    let stages = sync ? [0,3,4,5,6,8,11,12,13,14] : [0,3,4,5,6,8]
                    if stages.contains(v[2]) && v[3] <= 7 && v[6] <= 3 &&
                        v[12] <= 8 && v[13] <= (sync ? 15 : 10) && v[15] <= 1 &&
                        (!sync || (v[16] <= 3 && v[17] <= 6 && v[19] <= 45)) {
                        if adjustable {
                            let role = Int(p[24]), raw = Int(p[25])
                            let w = Int(p[26]) | Int(p[27]) << 8
                            let a = [w & 1, (w >> 4) & 7, (w >> 1) & 7, (w >> 7) & 7]
                            guard role < 4, w < 1024, a.allSatisfy((0...4).contains),
                                  AnglePreset.liftIndex(raw) != nil else {
                                events.append(.invalid("耳机返回了未知的仰头或环境音设置，已禁止写入。"))
                                continue
                            }
                            events.append(.profile(AngleSide(role: role, raw: raw, ambient: a, status: v)))
                        } else {
                            events.append(.liftReport(v))
                        }
                    } else if adjustable {
                        events.append(.invalid("仰头记录格式无法确认，请重新读取双耳。"))
                    }
                    continue
                }
                let build = String(decoding: p.suffix(8), as: UTF8.self)
                guard p.count == 30, p[0] == 76 || p[0] == 82,
                      p.dropFirst().elementsEqual("\u{0}2022.06.29/03.33.50/\(build)".utf8),
                      build == "NODS7411" || Self.canTune(build) else {
                    events.append(.invalid("无法确认耳机的固件构建信息。"))
                    continue
                }
                events.append(.build(p[0], build))
            case 0x60, 0x61:
                let p = Array(buffer[(i + 4)..<(end - 3)])
                let index = id == 0x60 ? 5 : 6
                if p.count > index {
                    let wear = Int(p[index])
                    events.append(.wear(wear >> 4, wear & 15))
                }
                if id == 0x60 {
                    if p.count >= 4 { events.append(.coupled(p[3] == 1)) }
                    continue
                }
                guard p.count >= 36, p[0] >= 8, p[4] <= 1, p[33] <= 1,
                      p[34] >> 4 <= 4, p[34] & 15 <= 4, p[35] <= 4 else {
                    events.append(.invalid("耳机扩展状态版本不符或参数无效。"))
                    continue
                }
                events.append(.extended(p[4] == 1, [Int(p[33]), Int(p[34] >> 4),
                                                     Int(p[34] & 15), Int(p[35])]))
            default:
                continue
            }
        }
        buffer.removeFirst(i)
        return events
    }
}

struct BudsSnapshot: Equatable {
    let build: String
    let coupled: Bool
    let ambient: [Int]
    let both: Bool
    var upRaw: Int? = nil
}

/// One management connection. A mixed or invalid build stays rejected until closed.
struct BudsReadback {
    private var build: String?
    private var sides = Set<UInt8>()
    private var ambient: [Int]?
    private var coupled = false
    private(set) var error: String?

    private var primary: AngleSide?
    private var secondary: AngleSide?

    mutating func queryAgain() {
        sides.removeAll()
        primary = nil
        secondary = nil
    }

    mutating func receive(_ sample: BudsPoseCodec.Sample) {
        switch sample {
        case let .build(side, marker):
            if let build = build, marker != build {
                error = "左右耳构建标识不一致，已禁止写入。"
            }
            build = marker
            sides.insert(side)
        case let .profile(side):
            guard BudsPoseCodec.hasThreeAngles(build), coupled, side.ambient == ambient,
                  (0...3).contains(side.role), AnglePreset.liftIndex(side.raw) != nil else {
                error = "仰头档位与耳机状态不一致，已禁止写入。"
                return
            }
            if let previous = side.primary ? primary : secondary,
               previous.role != side.role || previous.raw != side.raw {
                error = "读取时耳机主控或档位变化，请重新读取。"
                return
            }
            if side.primary { primary = side } else { secondary = side }
            if let p = primary, let s = secondary, p.role ^ s.role != 3 || p.raw != s.raw {
                error = "左右耳的仰头设置不一致，已禁止写入。"
            }
        case let .extended(pair, values):
            if let earlier = primary ?? secondary, earlier.ambient != values || !pair {
                error = "读取时双耳设置或连接发生变化，请重试。"
            }
            coupled = pair
            ambient = values
        case .coupled(false):
            // A later basic report alone cannot authorize a write.
            coupled = false
            primary = nil
            secondary = nil
        case let .invalid(reason):
            error = reason
        default: break
        }
    }

    var snapshot: BudsSnapshot? {
        guard error == nil, !sides.isEmpty, let build = build, let ambient = ambient else { return nil }
        let both = sides.contains(76) && sides.contains(82)
        return BudsSnapshot(build: build, coupled: coupled, ambient: ambient, both: both,
                            upRaw: both && coupled && secondary != nil ? primary?.raw : nil)
    }
}

/// Only uses the already connected paired device. All state is main-thread confined.
final class BudsSensor: NSObject, IOBluetoothRFCOMMChannelDelegate {
    var onData: (([String: Any]) -> Void)?

    private enum Job {
        case read
        case diagnostics
        case preflight([Int], [Int], String)
        case sent([Int], String)
        case verify([Int], String)
        var afterSend: Bool {
            switch self { case .sent, .verify: return true; default: return false }
        }
    }

    // The key stays on this Mac. It must be stable across the read,
    // write preflight, and post-write verification connections.
    private(set) var deviceKey: String?
    var canArchive: Bool { !measuring && job == nil }
    private var port: IOBluetoothRFCOMMChannel?
    private var timer: Timer?
    private var codec = BudsPoseCodec()
    private var report = BudsReadback()
    private var lastRead: BudsSnapshot?
    private var liftStatus: [Int]?
    private var requestedDial = false
    private var job: Job?
    private var deadline: Double = 0
    private var measuring = false
    private var opened = false
    private var subscribed = false
    private var started: Double = 0
    private var keepAlive: Double = 0
    private var lastPose: Double?
    private var now: Double { ProcessInfo.processInfo.systemUptime }

    private func state(_ value: String, _ text: String) {
        onData?(["type": "state", "state": value, "message": text])
    }

    private func deviceError(_ text: String) {
        onData?(["type": "device", "error": text])
    }

    func start() {
        guard Thread.isMainThread else {
            DispatchQueue.main.async { [weak self] in self?.start() }
            return
        }
        guard !measuring else { return }
        guard job == nil else { return state("error", "设备操作进行中，请稍后再开始测量。") }
        measuring = true
        open(.read)
    }

    func inspect() {
        guard Thread.isMainThread else {
            DispatchQueue.main.async { [weak self] in self?.inspect() }
            return
        }
        if case .read = job { return }
        if case .diagnostics = job { return }
        guard job == nil else { return deviceError("正在确认参数，请稍后再读取。") }
        if measuring, let channel = port {
            job = .read
            deadline = now + 7
            report.queryAgain()
            if opened && !send(BudsPoseCodec.queryBuild, to: channel) {
                finishError("无法查询耳机固件。")
            }
        } else {
            open(.read)
        }
    }

    func writePreset(_ values: [Int], expected: [Int]) {
        guard Thread.isMainThread else {
            DispatchQueue.main.async { [weak self] in self?.writePreset(values, expected: expected) }
            return
        }
        guard !measuring, job == nil, port == nil else {
            return deviceError("请先停止测量并等待设备读取完成。")
        }
        guard let old = lastRead, BudsPoseCodec.preset(values, expected: expected, current: old) != nil else {
            return deviceError("请确认双耳使用同一可调版本、自定义环境音关闭且参数有效。")
        }
        // Never authorize a write from cached data alone. A new connection
        // supplies a fresh automatic 0x61 plus build replies from both sides.
        lastRead = nil
        open(.preflight(values, expected, old.build))
    }

    private func open(_ task: Job) {
        job = task
        requestedDial = false
        liftStatus = nil
        let paired = IOBluetoothDevice.pairedDevices() as? [IOBluetoothDevice] ?? []
        let matches = paired.filter { $0.isConnected() && PairPolicy.matches($0.name) }
        guard matches.count == 1, let device = matches.first,
              let key = PairPolicy.key(device.addressString) else {
            return fail("请在 Mac 蓝牙设置里只连接一副使用默认名称的初代 Galaxy Buds Pro。")
        }
        switch task {
        case .read: deviceKey = key
        case .diagnostics, .preflight, .sent, .verify:
            guard deviceKey == key else { return fail("连接的耳机已变更，请重新读取。") }
        }
        let services = device.services as? [IOBluetoothSDPServiceRecord] ?? []
        var id: BluetoothRFCOMMChannelID = 0
        guard let service = services.first(where: { $0.getServiceName() == "GEARMANAGER" }),
              service.getRFCOMMChannelID(&id) == 0, id > 0 else {
            return fail("耳机管理服务暂不可用，请重新连接 Mac 后重试。")
        }
        var candidate: IOBluetoothRFCOMMChannel?
        guard device.isConnected(),
              device.openRFCOMMChannelAsync(&candidate, withChannelID: id, delegate: self) == 0,
              let channel = candidate else {
            return fail("无法打开耳机管理通道，请关闭其他耳机管理工具后重试。")
        }
        port = channel
        started = now
        deadline = started + 7
        let watcher = Timer(timeInterval: 0.25, repeats: true) { [weak self] _ in self?.checkStream() }
        timer = watcher
        RunLoop.main.add(watcher, forMode: .common)
        if measuring { state("connecting", "已连接 Mac，正在等待耳机姿态数据…") }
    }

    func stop() {
        guard Thread.isMainThread else {
            DispatchQueue.main.async { [weak self] in self?.stop() }
            return
        }
        let sent = job?.afterSend == true
        job = nil
        measuring = false
        closeStream()
        if sent { deviceError("已中止回读，写入结果尚未确认，请重新读取。") }
        state("off", "已停止读取耳机姿态。")
    }

    private func finishError(_ text: String) {
        let sent = job?.afterSend == true
        lastRead = nil
        job = nil
        if !measuring { closeStream() }
        deviceError(sent ? "已发送设置，尚未确认写入。\(text)请重新读取。" : text)
    }

    private func fail(_ text: String) {
        let live = measuring
        measuring = false
        finishError(text)
        if live { state("error", text) }
    }

    private func finish(_ value: BudsSnapshot, written: Bool) {
        lastRead = value
        job = nil
        if !measuring { closeStream() }
        var payload: [String: Any] = ["type": "device", "build": value.build, "coupled": value.coupled,
                                      "ambient": value.ambient, "both": value.both, "written": written]
        if let raw = value.upRaw { payload["upRaw"] = raw }
        if let status = liftStatus, !written, !measuring, BudsPoseCodec.queryLift(value) != nil {
            payload["liftStats"] = status
        }
        liftStatus = nil
        onData?(payload)
    }

    private func closeStream() {
        timer?.invalidate()
        timer = nil
        if let channel = port {
            port = nil
            _ = channel.setDelegate(nil)
            if subscribed { _ = send(BudsPoseCodec.packet(.unsubscribe), to: channel) }
            channel.close()
        }
        opened = false
        requestedDial = false
        subscribed = false
        codec = BudsPoseCodec()
        report = BudsReadback()
        lastPose = nil
    }

    deinit { closeStream() }

    private func send(_ bytes: [UInt8], to channel: IOBluetoothRFCOMMChannel) -> Bool {
        var packet = bytes
        let count = UInt16(packet.count)
        guard channel.isOpen(), channel.getMTU() >= count else { return false }
        return packet.withUnsafeMutableBytes {
            channel.writeSync($0.baseAddress!, length: count) == 0
        }
    }

    private func evaluate(_ channel: IOBluetoothRFCOMMChannel, timeout: Bool = false) {
        guard opened, port === channel else { return }
        if let reason = report.error { return finishError(reason) }
        guard let value = report.snapshot else {
            if timeout { finishError("未收到完整的构建标识和扩展状态。") }
            return
        }
        // On a three-angle build require fresh, independent records from both sides during
        // inspection, preflight and verification. Never authorize from a live stream.
        if case .sent = job { return }
        if job != nil, !measuring, BudsPoseCodec.hasThreeAngles(value.build), value.both, value.coupled,
           value.upRaw == nil {
            if timeout { return finishError("未收到双耳各自的仰头档位，已禁止写入。") }
            if !requestedDial {
                requestedDial = true
                deadline = now + 3.0
                guard let packet = BudsPoseCodec.queryLift(value), send(packet, to: channel) else {
                    return finishError("未能查询双耳仰头设置。")
                }
            }
            return
        }
        switch job {
        case .read:
            // Only an explicit, idle inspection can request the volatile report.
            // Its absence does not change the normal preset authorization rules.
            if !BudsPoseCodec.hasThreeAngles(value.build), !measuring, !timeout, let request = BudsPoseCodec.queryLift(value) {
                liftStatus = nil
                job = .diagnostics
                deadline = now + 1.5
                if !send(request, to: channel) { finish(value, written: false) }
            } else if value.both || !value.coupled || timeout {
                finish(value, written: false)
            }
        case .diagnostics:
            if liftStatus != nil || timeout { finish(value, written: false) }
        case let .preflight(values, expected, build):
            if !value.both && value.coupled && !timeout { return }
            guard value.build == build,
                  let packet = BudsPoseCodec.preset(values, expected: expected, current: value) else {
                return finishError("双耳固件、连接状态或原始设置发生变化，请重新读取。")
            }
            // This is the only 0x82 send site. Never retry this packet.
            job = .sent(values, build)
            deadline = now + 1.0
            if !send(packet, to: channel) { fail("设置指令发送失败。") }
        case let .verify(values, build):
            if !value.both && value.coupled && !timeout { return }
            guard value.build == build,
                  BudsPoseCodec.preset(values, expected: values, current: value) != nil else {
                return finishError("回读参数或双耳状态与目标不一致。")
            }
            finish(value, written: true)
        case .sent: break
        case nil:
            if measuring && lastRead != value { finish(value, written: false) }
        }
    }

    private func checkStream() {
        let current = now
        if port == nil {
            if case .verify = job, current >= deadline, let task = job {
                timer?.invalidate()
                timer = nil
                open(task)
            }
            return
        }
        guard let channel = port else { return }
        if job != nil && current >= deadline {
            switch job {
            case let .sent(values, build):
                // 0x61 is pushed at connection time. Neither a cached value
                // nor the generic ACK can prove that settings were applied.
                closeStream()
                job = .verify(values, build)
                deadline = current + 0.55
                let wait = Timer(timeInterval: 0.55, repeats: true) { [weak self] _ in self?.checkStream() }
                timer = wait
                RunLoop.main.add(wait, forMode: .common)
                return
            default:
                if !opened { return fail("打开耳机管理通道超时。") }
                evaluate(channel, timeout: true)
            }
        }
        guard port === channel, measuring else { return }
        if current - (lastPose ?? started) >= (lastPose == nil ? 9 : 6) {
            return fail("耳机未持续返回姿态，请确认双耳已佩戴且连接 Mac，再重试。")
        }
        if subscribed && current - keepAlive >= 1.75 {
            keepAlive = current
            if !send(BudsPoseCodec.packet(.keepAlive), to: channel) {
                fail("耳机连接已中断，请重新连接后重试。")
            }
        }
    }

    func rfcommChannelOpenComplete(_ channel: IOBluetoothRFCOMMChannel!, status: IOReturn) {
        guard let channel = channel else { return }
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.port === channel, !self.opened else { return }
            guard status == 0 else { return self.fail("无法打开耳机管理通道。") }
            self.opened = true
            if self.measuring {
                guard self.send(BudsPoseCodec.packet(.subscribe), to: channel) else {
                    return self.fail("无法订阅耳机姿态，请重新连接后重试。")
                }
                self.subscribed = true
                self.keepAlive = self.now
            }
            guard self.send(BudsPoseCodec.queryBuild, to: channel) else {
                return self.finishError("无法查询耳机固件。")
            }
            self.evaluate(channel)
        }
    }

    func rfcommChannelClosed(_ channel: IOBluetoothRFCOMMChannel!) {
        guard let channel = channel else { return }
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.port === channel else { return }
            self.fail("耳机管理通道已断开，请连接 Mac 后重试。")
        }
    }

    func rfcommChannelData(_ channel: IOBluetoothRFCOMMChannel!,
                           data bytes: UnsafeMutableRawPointer!, length count: Int) {
        guard let channel = channel, let bytes = bytes, count > 0 else { return }
        let data = Array(UnsafeRawBufferPointer(start: bytes, count: count))
        let received = now
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.port === channel else { return }
            if case .sent = self.job { return } // use the reopened channel exclusively
            var updated = false
            for event in self.codec.feed(data) {
                guard self.port === channel else { return }
                switch event {
                case let .profile(side):
                    guard self.requestedDial, self.job != nil, !self.measuring else { continue }
                    self.report.receive(event)
                    if side.primary { self.liftStatus = side.status }
                    updated = true
                case let .liftReport(status):
                    if case .diagnostics = self.job, let snapshot = self.report.snapshot,
                       status.count == (snapshot.build == "LIFT7420" ? 20 : 16),
                       BudsPoseCodec.queryLift(snapshot) != nil {
                        self.liftStatus = status
                        updated = true
                    }
                case let .wear(left, right):
                    if self.measuring { self.onData?(["type": "wear", "left": left, "right": right]) }
                case let .pose(q, side):
                    guard self.subscribed else { continue }
                    let first = self.lastPose == nil
                    self.lastPose = received
                    if first { self.state("live", "正在读取耳机姿态。") }
                    guard self.port === channel else { return }
                    self.onData?(["type": "frame", "t": received * 1000, "q": q, "side": side])
                default:
                    self.report.receive(event)
                    updated = true
                }
            }
            if updated { self.evaluate(channel) }
        }
    }
}
