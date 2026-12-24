// SPDX-License-Identifier: GPL-3.0-only
// Offline SM-R190 fixtures. No Bluetooth channel is opened.
func runSensorTests() {
    func wire(_ id: UInt8, _ payload: [UInt8], flags: UInt8 = 0x10) -> [UInt8] {
        let body = [id] + payload
        var crc: UInt16 = 0
        for b in body {
            crc ^= UInt16(b) << 8
            for _ in 0..<8 { crc = (crc << 1) ^ (crc & 0x8000 == 0 ? 0 : 0x1021) }
        }
        return [253, UInt8(body.count + 2), flags] + body + [UInt8(crc & 255), UInt8(crc >> 8), 221]
    }
    func marker(_ side: String, _ name: String = "TUNE7412") -> [UInt8] {
        wire(0x28, Array("\(side)\u{0}2022.06.29/03.33.50/\(name)".utf8))
    }
    func read(_ packets: [UInt8]) -> BudsReadback {
        var codec = BudsPoseCodec()
        var report = BudsReadback()
        for event in codec.feed(packets) { report.receive(event) }
        return report
    }
    var p = [UInt8](repeating: 0, count: 38)
    p[0] = 10
    p[4] = 1
    p[6] = 0x13
    p[34] = 0x22
    p[35] = 2
    let left = marker("L"), right = marker("R")
    let status = wire(0x61, p, flags: 0xdc)
    let original = [0, 2, 2, 2], target = [0, 1, 4, 3]
    func preset(_ snapshot: BudsSnapshot, _ input: [Int], _ prior: [Int]) -> [UInt8]? {
        BudsPoseCodec.preset(input, expected: prior, current: snapshot)
    }
    let good = read(status + left + right).snapshot!
    precondition(good == BudsSnapshot(build: "TUNE7412", coupled: true, ambient: original, both: true))
    precondition(BudsPoseCodec.queryBuild == [0xfd,3,0,0x28,0x6a,0xa5,0xdd])
    precondition(preset(good, target, original) == [0xfd,7,0,0x82,0,1,4,3,0xc4,0xad,0xdd])
    let incoming = left + right + status
    for i in 0...incoming.count {
        var codec = BudsPoseCodec()
        var report = BudsReadback()
        for bytes in [Array(incoming.prefix(i)), Array(incoming.dropFirst(i))] {
            for event in codec.feed(bytes) { report.receive(event) }
        }
        precondition(report.snapshot == good)
    }
    var next = p
    next[0] = 8
    next[34] = 0x14
    next[35] = 3
    let fresh = read(right + wire(0x61, next) + left).snapshot!
    precondition(fresh.ambient == target && fresh.both)
    precondition(preset(fresh, target, original) == nil)
    precondition(preset(fresh, original, target) != nil)
    precondition(read(left + right + wire(0x42, [0x82,0,1,4,3])).snapshot == nil)

    let onlyOne = read(left + left + status).snapshot!
    precondition(!onlyOne.both && preset(onlyOne, target, original) == nil)
    let liftL = marker("L", "LIFT7418"), liftR = marker("R", "LIFT7418")
    let bothLift = read(liftL + liftR + status).snapshot!
    precondition(bothLift.build == "LIFT7418" && bothLift.both && bothLift.coupled)
    precondition(preset(bothLift, target, original) == preset(good, target, original))
    precondition(preset(read(liftL + status).snapshot!, target, original) == nil)
    precondition(read(liftR + left + status).snapshot == nil)
    precondition(read(liftL + right + status).snapshot == nil)
    precondition(read(liftL + liftR + status + right).snapshot == nil)
    precondition(read(liftL + marker("R", "LIFT7419") + status).snapshot == nil)
    let watchL = marker("L", "LIFT7419"), watchR = marker("R", "LIFT7419")
    let pair19 = read(watchL + watchR + status).snapshot!
    precondition(pair19.build == "LIFT7419" && pair19.both && pair19.coupled)
    precondition(preset(pair19, target, original) == preset(good, target, original))
    precondition(read(watchL + marker("R", "LIFT7420") + status).snapshot == nil)
    let request19 = Array("LQ19".utf8)
    precondition(BudsPoseCodec.queryLift(pair19) == wire(0x28, request19, flags: 0))
    precondition(BudsPoseCodec.queryLift(bothLift) == nil && BudsPoseCodec.queryLift(good) == nil)
    precondition(BudsPoseCodec.queryLift(read(watchL + status).snapshot!) == nil)
    var counts: [UInt8] = [1,1,8,0,141,2,1,1,1,1,0,24,1,7,0,1]
    let diagFrame = wire(0x28, request19 + counts)
    for i in 0...diagFrame.count {
        var codec = BudsPoseCodec()
        let a = codec.feed(Array(diagFrame.prefix(i)))
        let b = codec.feed(Array(diagFrame.dropFirst(i)))
        precondition(a+b == [.liftReport(counts.map(Int.init))])
    }
    precondition(read(diagFrame + status).snapshot == nil)
    precondition(read(watchL + diagFrame + status + watchR).snapshot == pair19)
    for i in [2,3,6,12,13,15] {
        var codec = BudsPoseCodec()
        let old = counts[i]
        counts[i] = 255
        precondition(codec.feed(wire(0x28, request19 + counts)).isEmpty)
        counts[i] = old
    }
    print("PASS fixed report request gated on matching LIFT7419. Fragmented responses, invalid fields, mixed builds and previous versions checked.")
    let syncL = marker("L", "LIFT7420"), syncR = marker("R", "LIFT7420")
    let pair20 = read(syncL + syncR + status).snapshot!
    let request20 = Array("LQ20".utf8)
    precondition(BudsPoseCodec.queryLift(pair20) == wire(0x28, request20, flags: 0))
    precondition(BudsPoseCodec.queryLift(read(syncL + status).snapshot!) == nil)
    precondition(read(syncL + marker("R", "LIFT7421") + status).snapshot == nil)
    precondition(preset(pair20, target, original) == preset(good, target, original))
    var stats: [UInt8] = [1,1,14,0,141,2,1,1,0,0,1,24,3,7,0,0,3,4,1,19]
    let f = wire(0x28, request20 + stats)
    for i in 0...f.count {
        var codec = BudsPoseCodec()
        let a = codec.feed(Array(f.prefix(i)))
        let b = codec.feed(Array(f.dropFirst(i)))
        precondition(a+b == [.liftReport(stats.map(Int.init))])
    }
    for (i,value) in [(2,15),(3,8),(6,4),(12,9),(13,16),(15,2),(16,4),(17,7),(19,46)] {
        var codec = BudsPoseCodec()
        let old = stats[i]
        stats[i] = UInt8(value)
        precondition(codec.feed(wire(0x28, request20 + stats)).isEmpty)
        stats[i] = old
    }
    print("PASS LIFT7420 fixed LQ20 report. Dual builds, all fragment boundaries and 9 invalid field ranges.")
    // 7421 requires a new read from both physical sides, not two copies
    // from the same bud. Replies can arrive in either order.
    let tag = Array("LQ21".utf8)
    let headers = marker("L", "LIFT7421") + marker("R", "LIFT7421") + status
    func dial(_ role: UInt8, _ raw: UInt8 = 0, _ word: UInt16 = 0x124) -> [UInt8] {
        let payload = tag + stats + [role,raw,UInt8(word & 255),UInt8(word >> 8)]
        return wire(0x28, payload)
    }
    let first = read(headers).snapshot!
    precondition(BudsPoseCodec.queryLift(first) == wire(0x28, tag, flags: 0))
    precondition(first.upRaw == nil && preset(first, target, original) == nil)
    for side: UInt8 in [0,1] {
        let other = 3 - side
        let complete = headers + dial(other) + dial(side)
        let initial = read(complete).snapshot!
        precondition(initial.upRaw == 0 && initial.ambient == original)
        precondition(read(headers + dial(side) + dial(other)).snapshot == initial)
        precondition(read(headers + dial(side) + dial(side)).snapshot?.upRaw == nil)
        precondition(read(headers + dial(other) + dial(other)).snapshot?.upRaw == nil)
        precondition(read(headers + dial(side) + dial(side + 2)).error != nil)
        precondition(read(headers + dial(side) + dial(other, 164)).error != nil)
        precondition(read(headers + dial(side) + dial(other, 0, 0x104)).error != nil)
        precondition(read(headers + dial(side) + dial(side, 166)).error != nil)
        for i in 0...complete.count {
            var codec = BudsPoseCodec(), report = BudsReadback()
            for bytes in [Array(complete.prefix(i)), Array(complete.dropFirst(i))] {
                for item in codec.feed(bytes) { report.receive(item) }
            }
            precondition(report.snapshot == initial)
            report.queryAgain()
            precondition(report.snapshot == nil)
        }
        let second = read(headers + dial(side,168) + dial(other,168)).snapshot!
        precondition(second.upRaw == 168)
        precondition(preset(second, original+[0], original+[0]) == nil)
        precondition(preset(second, original+[0], original+[168]) == wire(0x82,[0,2,2,2,85,33,168,165],flags:0))
    }
    let valid21 = read(headers + dial(0) + dial(3)).snapshot!
    for bad in [dial(4),dial(3,255),dial(1,159),dial(1,171),dial(0,0,0x524),dial(3,0,0x12e)] {
        precondition(read(headers + bad).error != nil)
    }
    for bad in [[],original,original+[255],original+[165],original+[171],original+[-1],[0,0,0,0,0],[0,5,0,2,168],[1,0,2,2,160]] {
        precondition(preset(valid21, bad, original+[0]) == nil)
    }
    var all21 = Set<[UInt8]>()
    for n in 0...10 {
        for t in 0...10 {
            let a=AnglePreset.encode(nod:n,turn:t)!
            for u in 0...10 {
                let raw=AnglePreset.liftRaw(u)!
                precondition(AnglePreset.liftIndex(raw)==u)
                let f=preset(valid21,a+[raw],original+[0])!
                let payload=a.map(UInt8.init)+[85,33,0,UInt8(160+u)]
                precondition(f == wire(0x82,payload,flags:0) && all21.insert(f).inserted)
                precondition(preset(pair20, a+[raw], original+[0]) == nil)
            }
        }
    }
    precondition(all21.count == 1331 && AnglePreset.liftRaw(11) == nil && AnglePreset.liftRaw(-1) == nil)
    print("PASS LIFT7421 independent sides, every split, stale input, legacy separation, 1331 unique settings and restore")
    let toneHeaders=marker("L","TONE7422")+marker("R","TONE7422")+status
    let tonePair=read(toneHeaders+dial(1,168)+dial(2,168)).snapshot!
    precondition(tonePair.both && tonePair.upRaw==168 && BudsPoseCodec.queryLift(tonePair)==wire(0x28,tag,flags:0))
    precondition(read(marker("R","TONE7422")+marker("L","LIFT7421")+status).snapshot==nil)
    for n in 0...10 {
        for t in 0...10 {
            for u in 0...10 {
                let val=AnglePreset.encode(nod:n,turn:t)!+[AnglePreset.liftRaw(u)!]
                let target=preset(tonePair,val,original+[168])
                precondition(target != nil && target == preset(read(headers+dial(1,168)+dial(2,168)).snapshot!,val,original+[168]))
            }
        }
    }
    print("PASS TONE7422 requires both markers and retains all 1331 LIFT7421 settings packets.")
    let walkHeaders=marker("L","WALK7423")+marker("R","WALK7423")+status
    let walkPair=read(walkHeaders+dial(1,168)+dial(2,168)).snapshot!
    precondition(walkPair.both && walkPair.upRaw==168 && BudsPoseCodec.queryLift(walkPair)==wire(0x28,tag,flags:0))
    precondition(read(marker("R","WALK7423")+marker("L","TONE7422")+status).snapshot==nil)
    for n in 0...10 {
        for t in 0...10 {
            for u in 0...10 {
                let val=AnglePreset.encode(nod:n,turn:t)!+[AnglePreset.liftRaw(u)!]
                let target=preset(walkPair,val,original+[168])
                precondition(target != nil && target == preset(read(headers+dial(1,168)+dial(2,168)).snapshot!,val,original+[168]))
            }
        }
    }
    print("PASS WALK7423 requires both markers and retains all 1331 LIFT7421 settings packets.")
    let stepHeaders=marker("L","STEP7424")+marker("R","STEP7424")+status
    let stepPair=read(stepHeaders+dial(1,168)+dial(2,168)).snapshot!
    precondition(stepPair.both && stepPair.upRaw==168 && BudsPoseCodec.queryLift(stepPair)==wire(0x28,tag,flags:0))
    precondition(read(marker("R","STEP7424")+marker("L","WALK7423")+status).snapshot==nil)
    for n in 0...10 {
        for t in 0...10 {
            for u in 0...10 {
                let val=AnglePreset.encode(nod:n,turn:t)!+[AnglePreset.liftRaw(u)!]
                let target=preset(stepPair,val,original+[168])
                precondition(target != nil && target == preset(read(headers+dial(1,168)+dial(2,168)).snapshot!,val,original+[168]))
            }
        }
    }
    print("PASS STEP7424 requires both markers and retains all 1331 LIFT7421 settings packets.")
    let stock = read(marker("L", "NODS7411") + marker("R", "NODS7411") + status).snapshot!
    precondition(stock.build == "NODS7411" && preset(stock, target, original) == nil)
    for invalid in [marker("L", "NODS7411"), marker("R", "TUNE7413"), marker("X"),
                    marker("L", "TUNE7412 "), wire(0x28, Array("R 2022.06.29/03.33.50/TUNE7412".utf8))] {
        let report = read(left + invalid + right + status)
        precondition(report.error != nil && report.snapshot == nil)
    }
    for (offset, value) in [(0,7),(4,2),(33,2),(34,0x50),(34,0x25),(35,5)] {
        var invalid = p
        invalid[offset] = UInt8(value)
        precondition(read(incoming + wire(0x61, invalid)).snapshot == nil)
    }
    for length in 0..<36 {
        precondition(read(incoming + wire(0x61, Array(p.prefix(length)))).snapshot == nil)
    }
    for invalid in [[], [0], [1,2,2,2], [0,-1,0,1], [0,4,5,0], [0,0,0,5], [0,0,0,0,0]] {
        precondition(preset(good, invalid, original) == nil)
    }
    var enabled = p
    enabled[33] = 1
    let active = read(left + wire(0x61, enabled) + right).snapshot!
    precondition(preset(active, target, active.ambient) == nil)
    var broken = status
    broken[13] ^= 1
    precondition(read(left + right + broken).snapshot == nil)
    var solo = p
    solo[4] = 0
    let disconnected = wire(0x60, [1,79,68,0,1,0x11])
    for packet in [wire(0x61, solo), disconnected] {
        let one = read(incoming + packet).snapshot!
        precondition(!one.coupled && preset(one, target, original) == nil)
    }
    var recheck = read(incoming)
    recheck.queryAgain()
    precondition(recheck.snapshot == nil)
    recheck.receive(.build(76, "TUNE7412"))
    precondition(recheck.snapshot == onlyOne)
    print("PASS paired build and ambient validation, packet framing, low/high nibble order, conflicting markers and write guards")
}
