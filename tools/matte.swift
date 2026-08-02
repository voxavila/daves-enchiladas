// Cuts the subject out of a photo using Vision's foreground-instance
// segmentation, writing a PNG with a real alpha channel.
//
//   swift tools/matte.swift <input.png> <output.png>
//
// The colour flood fill in prepare-assets.mjs works for flat illustration on a
// flat backdrop, but it cannot handle a photograph: Dave's white plate is the
// same colour as the white studio backdrop, and the gap framed by his arms is
// enclosed, so a fill seeded from the border can never reach it. Segmentation
// solves both because it identifies the *subject* rather than matching colours.

import AppKit
import CoreImage
import Foundation
import Vision

func fail(_ message: String) -> Never {
    FileHandle.standardError.write("matte: \(message)\n".data(using: .utf8)!)
    exit(1)
}

guard CommandLine.arguments.count == 3 else {
    fail("usage: matte <input> <output>")
}

let inputURL = URL(fileURLWithPath: CommandLine.arguments[1])
let outputURL = URL(fileURLWithPath: CommandLine.arguments[2])

guard let image = CIImage(contentsOf: inputURL) else {
    fail("could not read \(inputURL.path)")
}

let request = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: image, options: [:])

do {
    try handler.perform([request])
} catch {
    fail("segmentation failed: \(error.localizedDescription)")
}

guard let result = request.results?.first, !result.allInstances.isEmpty else {
    fail("no foreground subject found")
}

do {
    // All instances together — Dave, his arms and the plate can come back as
    // separate instances, and we want the lot.
    let masked = try result.generateMaskedImage(
        ofInstances: result.allInstances,
        from: handler,
        croppedToInstancesExtent: false
    )

    let output = CIImage(cvPixelBuffer: masked)
    let context = CIContext()
    guard let colorSpace = CGColorSpace(name: CGColorSpace.sRGB) else {
        fail("could not create sRGB colour space")
    }
    try context.writePNGRepresentation(
        of: output,
        to: outputURL,
        format: .RGBA8,
        colorSpace: colorSpace
    )
    print("matte: \(result.allInstances.count) instance(s) -> \(outputURL.lastPathComponent)")
} catch {
    fail("could not write mask: \(error.localizedDescription)")
}
