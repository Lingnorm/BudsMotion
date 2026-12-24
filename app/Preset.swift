// SPDX-License-Identifier: GPL-3.0-only
import Foundation

import CryptoKit

// Match only the classic audio device, not the companion LE entry.
enum PairPolicy {
    static func matches(_ name: String?) -> Bool {
        guard let name = name else { return false }
        return name.range(of: #"^Galaxy Buds Pro(?: \([A-Fa-f0-9]{4}\))?\z"#,
                          options: .regularExpression) != nil
    }
    static func key(_ address: String?) -> String? {
        guard let address = address else { return nil }
        let hex = address.lowercased().filter { $0 != ":" && $0 != "-" }
        guard hex.count == 12, hex.allSatisfy({ $0.isHexDigit && $0.isASCII }),
              hex != "000000000000", hex != "ffffffffffff" else { return nil }
        return SHA256.hash(data: Data(("BudsMotion-v1:" + hex).utf8))
            .map { String(format: "%02x", $0) }.joined()
    }
}

enum AnglePreset {
    static func indices(_ values: [Int]) -> [Int]? {
        guard (4...5).contains(values.count), let pair = decode(Array(values.prefix(4))) else { return nil }
        if values.count == 4 { return pair }
        guard let up = liftIndex(values[4]), liftRaw(up) == values[4] else { return nil }
        return pair + [up]
    }
    /// 15 degrees is represented by a zero byte on disk, not by a new preference.
    static func liftRaw(_ index:Int) -> Int? {
        guard (0...10).contains(index) else {return nil}
        return index == 5 ? 0 : 160+index
    }
    static func liftIndex(_ raw:Int) -> Int? {
        if raw == 0 {return 5}
        return (160...170).contains(raw) ? raw-160 : nil
    }
    static func encode(nod:Int, turn:Int) -> [Int]? {
        guard (0...10).contains(nod), (0...10).contains(turn) else {return nil}
        let v = nod * 11 + turn + 1
        let packed = v >= 32 ? v+1 : v
        return [0,packed/25,packed/5%5,packed%5]
    }
    static func decode(_ v:[Int]) -> [Int]? {
        guard v.count==4,v[0]==0,v.allSatisfy({(0...4).contains($0)}) else {return nil}
        let raw = v[1]*25 + v[2]*5 + v[3]
        guard (1...122).contains(raw), raw != 32 else {return nil}
        let index=raw-1-(raw>32 ? 1:0)
        return [index/11,index%11]
    }
}

/// First confirmed preset per pair and firmware. A corrupt file blocks
/// writes and is never replaced. Neither address nor poses enter this file.
struct PresetArchive {
    static var directory: URL {
        FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/Application Support/Buds Motion Community/Presets")
    }
    struct Snapshot: Codable, Equatable {
        let key: String
        let build: String
        let values: [Int]
    }
    let root: URL
    init(root: URL = directory) { self.root = root }

    func load(key: String, build: String, first: [Int]? = nil) -> [Int]? {
        guard key.count == 64, key.allSatisfy({$0.isHexDigit && $0.isASCII}),
              BudsPoseCodec.canTune(build) else { return nil }
        let file = root.appendingPathComponent(key+"-"+build+".json")
        let count = BudsPoseCodec.hasThreeAngles(build) ? 5 : 4
        func valid(_ v: [Int]) -> Bool { v.count == count && AnglePreset.indices(v) != nil }
        let fm = FileManager.default
        do {
            if !fm.fileExists(atPath: file.path), let values = first, valid(values) {
                try fm.createDirectory(at: root, withIntermediateDirectories: true,
                    attributes: [.posixPermissions: 0o700])
                let entry = Snapshot(key: key, build: build, values: values)
                try JSONEncoder().encode(entry).write(to: file, options: .withoutOverwriting)
            }
            let bytes = try Data(contentsOf: file)
            guard bytes.count < 2048 else { return nil }
            let entry = try JSONDecoder().decode(Snapshot.self, from: bytes)
            guard entry.key == key, entry.build == build, valid(entry.values) else { return nil }
            return entry.values
        } catch { return nil }
    }
}
