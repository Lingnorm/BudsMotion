// SPDX-License-Identifier: GPL-3.0-only
import Foundation
// Reproduce the changing sequence bits in SM-R190 hands-free posture reports.
func checksum(_ input:[UInt8])->UInt16 {
    var r:UInt16=0
    for b in input {
        r ^= UInt16(b) << 8
        for _ in 0..<8 { r = (r<<1) ^ ((r & 32768)>0 ? 0x1021 : 0) }
    }
    return r
}
var test=BudsPoseCodec()
let bytes:[UInt8]=[194,32,0x10,0x27,0,0,0,0,0,0,1]
let crc=checksum(bytes)
let flags:[UInt8]=[28,92,156,220]
for v in flags {
    let frame:[UInt8]=[253,13,v]+bytes+[UInt8(crc&255),UInt8(crc>>8),221]
    for split in 1..<frame.count {
        precondition(test.feed(Array(frame.prefix(split))).isEmpty)
        let data=test.feed(Array(frame.dropFirst(split)))
        precondition(data==[.pose([10000,0,0,0],1)])
    }
    var broken=frame
    broken[14] ^= 7
    precondition(test.feed(broken+frame+frame).count==2)
}
precondition(BudsPoseCodec.packet(.subscribe)==[253,4,0,195,0,7,67,221])
precondition(BudsPoseCodec.packet(.unsubscribe)==[253,4,0,195,1,38,83,221])
print("PASS all four observed high-byte flags with every packet split, coalescing and CRC")

var allProfiles=Set<[Int]>()
for n in 0...10 {
    for t in 0...10 {
        let v=AnglePreset.encode(nod:n,turn:t)!
        precondition(AnglePreset.decode(v)==[n,t])
        precondition(allProfiles.insert(v).inserted)
    }
}
precondition(AnglePreset.encode(nod:5,turn:5)==[0,2,2,2])
precondition(AnglePreset.encode(nod:7,turn:7)==[0,3,2,1])
precondition(AnglePreset.encode(nod:11,turn:5)==nil)
for bad in [[0,0,0,0],[0,1,1,2],[0,4,4,3],[0,4,4,4],[1,2,2,2],[0,2,5,0],[]] {
    precondition(AnglePreset.decode(bad)==nil)
}
print("PASS 121 unique profiles, original and reserved codes, invalid or enabled custom ambient")
runSensorTests()

for (name, accept) in [("Galaxy Buds Pro",true),("Galaxy Buds Pro (A1b2)",true),
                       ("Galaxy Buds Pro (A1b2) LE",false),("Galaxy Buds2 Pro",false),
                       ("Galaxy Buds Pro (zzzz)",false),("Galaxy Buds Pro  ",false)] {
    precondition(PairPolicy.matches(name) == accept)
}
precondition(!PairPolicy.matches(nil))
precondition(PairPolicy.key(nil)==nil && PairPolicy.key(String(repeating:"0",count:12))==nil)
let pairA = PairPolicy.key(String(repeating:"a1",count:6))!
let pairB = PairPolicy.key(String(repeating:"b2",count:6))!
precondition(pairA != pairB)
precondition(pairA == PairPolicy.key(Array(repeating:"A1",count:6).joined(separator:"-")))
let folder=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
let archive=PresetArchive(root:folder)
let a=[0,1,1,3,170], b=[0,2,2,2,0]
defer {try? FileManager.default.removeItem(at:folder)}
precondition(archive.load(key:pairA,build:"STEP7424")==nil)
precondition(archive.load(key:pairA,build:"STEP7424",first:[1,2,2,2,0])==nil)
precondition(archive.load(key:pairA,build:"STEP7424",first:[0,2,2,2,255])==nil)
precondition(archive.load(key:pairA,build:"STEP7424",first:a)==a)
precondition(archive.load(key:pairA,build:"STEP7424",first:b)==a)
precondition(archive.load(key:pairB,build:"STEP7424",first:b)==b)
precondition(archive.load(key:pairA,build:"WALK7423")==nil)
precondition(archive.load(key:pairA,build:"TUNE7412",first:b)==nil)
precondition(archive.load(key:pairA,build:"TUNE7412",first:[0,2,2,2])==[0,2,2,2])
precondition(archive.load(key:pairA,build:"UNKNOWN",first:b)==nil)
let targetFile=folder.appendingPathComponent(pairA+"-STEP7424.json")
try Data("corrupt".utf8).write(to:targetFile)
precondition(archive.load(key:pairA,build:"STEP7424",first:b)==nil)
precondition(archive.load(key:pairB,build:"STEP7424")==b)
print("PASS model selection, separate pair and build backups, first-read retention and corruption handling")
