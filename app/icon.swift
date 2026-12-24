// SPDX-License-Identifier: GPL-3.0-only
// Run with swift icon.swift <target.icns> on macOS.
import AppKit

typealias Point = NSPoint
typealias Shape = NSBezierPath

func ink(_ rgb: Int, _ alpha: CGFloat = 1) -> NSColor {
    NSColor(srgbRed: CGFloat((rgb >> 16) & 255) / 255,
            green: CGFloat((rgb >> 8) & 255) / 255,
            blue: CGFloat(rgb & 255) / 255, alpha: alpha)
}

func fill(_ shape: Shape, _ color: NSColor) {
    color.setFill()
    shape.fill()
}

func shade(_ shape: Shape, _ start: NSColor, _ end: NSColor, _ angle: CGFloat = -90) {
    NSGradient(starting: start, ending: end)!.draw(in: shape, angle: angle)
}

func glow(_ shape: Shape, _ color: NSColor, _ blur: CGFloat, _ y: CGFloat = 0) {
    NSGraphicsContext.saveGraphicsState()
    defer { NSGraphicsContext.restoreGraphicsState() }
    let shadow = NSShadow()
    shadow.shadowColor = color
    shadow.shadowBlurRadius = blur
    shadow.shadowOffset = NSSize(width: 0, height: y)
    shadow.set()
    fill(shape, color)
}

func tile(inset: CGFloat) -> Shape {
    // Long, gradual corners keep the silhouette close to a macOS icon grid.
    let a = 100 + inset, b = 924 - inset
    let h: CGFloat = 274, k: CGFloat = 182
    let p = Shape()
    p.move(to: Point(x: a+h, y: a))
    p.line(to: Point(x: b-h, y: a))
    p.curve(to: Point(x: b, y: a+h), controlPoint1: Point(x: b-h+k, y: a),
            controlPoint2: Point(x: b, y: a+h-k))
    p.line(to: Point(x: b, y: b-h))
    p.curve(to: Point(x: b-h, y: b), controlPoint1: Point(x: b, y: b-h+k),
            controlPoint2: Point(x: b-h+k, y: b))
    p.line(to: Point(x: a+h, y: b))
    p.curve(to: Point(x: a, y: b-h), controlPoint1: Point(x: a+h-k, y: b),
            controlPoint2: Point(x: a, y: b-h+k))
    p.line(to: Point(x: a, y: a+h))
    p.curve(to: Point(x: a+h, y: a), controlPoint1: Point(x: a, y: a+h-k),
            controlPoint2: Point(x: a+h-k, y: a))
    p.close()
    return p
}

func capsule(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> Shape {
    Shape(roundedRect: NSRect(x: x - w/2, y: y - h/2, width: w, height: h),
          xRadius: w/2, yRadius: w/2)
}

func shell(_ w: CGFloat, _ h: CGFloat, _ y: CGFloat = 0) -> Shape {
    let p = Shape()
    p.move(to: Point(x: 0, y: y+h))
    for s: CGFloat in [1, -1] {
        p.curve(to: Point(x: s*w, y: y), controlPoint1: Point(x: s*w*0.72, y: y+s*h),
                controlPoint2: Point(x: s*w, y: y+s*h*0.82))
        p.curve(to: Point(x: 0, y: y-s*h), controlPoint1: Point(x: s*w, y: y-s*h*0.82),
                controlPoint2: Point(x: s*w*0.72, y: y-s*h))
    }
    p.close()
    return p
}

func drawMark(pixels: Int) {
    let scale = CGFloat(pixels) / 1024
    let small = pixels <= 32
    let transform = NSAffineTransform()
    transform.scale(by: scale)
    transform.concat()
    let base = tile(inset: 0)
    glow(base, ink(0x000519, 0.32), 18*scale, -12*scale)
    shade(base, ink(0x47657D), ink(0x071123))
    shade(tile(inset: 4), ink(0x16324E), ink(0x040A19), -65)

    let trail = Shape()
    trail.move(to: Point(x: 205, y: 601))
    trail.curve(to: Point(x: 682, y: 799), controlPoint1: Point(x: 277, y: 774),
                controlPoint2: Point(x: 487, y: 870))
    trail.curve(to: Point(x: 659, y: 746), controlPoint1: Point(x: 720, y: 784),
                controlPoint2: Point(x: 701, y: 733))
    trail.curve(to: Point(x: 205, y: 601), controlPoint1: Point(x: 481, y: 812),
                controlPoint2: Point(x: 308, y: 739))
    trail.close()
    shade(trail, ink(0xFA8F32, 0.52), ink(0xFFC65C), 5)
    let dot = capsule(766, 717, 83, 83)
    glow(dot, ink(0xFFB633, 0.35), 30*scale)
    shade(dot, ink(0xFFDC77), ink(0xFF972E), -58)

    let pose = NSAffineTransform()
    pose.translateX(by: 512, yBy: 466)
    pose.rotate(byDegrees: -9)
    pose.concat()
    for side: CGFloat in [-1, 1] {
        let ear = capsule(side * 271, -5, small ? 79 : 70, 164)
        shade(ear, ink(0xA2FFDE), ink(0x20C5B5))
    }
    let face = shell(208, 175)
    glow(face, ink(0x0AE8D7, 0.16), 42*scale)
    shade(face, ink(0xB9FFE4), ink(0x28DDC0), -67)
    let visor = shell(161, 118, 0)
    shade(visor, ink(0x061127), ink(0x0D2B3E))
    for side: CGFloat in [-1, 1] {
        let eye = capsule(side * 66, 0, small ? 58 : 47, 98)
        glow(eye, ink(0x3CFFE2, 0.31), 20*scale)
        shade(eye, ink(0xC3FFEB), ink(0x60FFD9))
    }
}

func render(_ pixels: Int) throws -> Data {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels,
        pixelsHigh: pixels, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
        isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 32)!
    NSGraphicsContext.saveGraphicsState()
    defer { NSGraphicsContext.restoreGraphicsState() }
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    NSGraphicsContext.current!.cgContext.clear(CGRect(x: 0, y: 0, width: pixels, height: pixels))
    drawMark(pixels: pixels)
    guard let png = bitmap.representation(using: .png, properties: [:]) else {
        throw CocoaError(.fileWriteUnknown)
    }
    return png
}

let files = FileManager.default
guard CommandLine.arguments.count == 2 else { exit(2) }
let target = URL(fileURLWithPath: CommandLine.arguments[1])
let work = files.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".iconset")
try files.createDirectory(at: work, withIntermediateDirectories: false)
defer { try? files.removeItem(at: work) }
for size in [16, 32, 128, 256, 512] {
    for factor in [1, 2] {
        let name = "icon_\(size)x\(size)\(factor == 2 ? "@2x" : "").png"
        try render(size * factor).write(to: work.appendingPathComponent(name))
    }
}
let process = Process()
process.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
process.arguments = ["-c", "icns", "-o", target.path, work.path]
try process.run()
process.waitUntilExit()
if process.terminationStatus != 0 { throw CocoaError(.fileWriteUnknown) }
print(target.path)
