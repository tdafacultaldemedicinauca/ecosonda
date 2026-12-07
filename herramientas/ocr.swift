// Uso: swift ocr.swift <imagen.png>  → JSON [{texto,x,y,w,h}] (coordenadas 0-1, origen arriba-izquierda)
import Foundation
import Vision
import AppKit

let ruta = CommandLine.arguments[1]
guard let img = NSImage(contentsOfFile: ruta),
      let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
    FileHandle.standardError.write("no se pudo abrir \(ruta)\n".data(using: .utf8)!); exit(1)
}
let req = VNRecognizeTextRequest()
req.recognitionLevel = .accurate
req.recognitionLanguages = ["es-ES"]
req.usesLanguageCorrection = false
try VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
var salida: [[String: Any]] = []
for obs in req.results ?? [] {
    guard let t = obs.topCandidates(1).first else { continue }
    let b = obs.boundingBox
    salida.append(["texto": t.string, "x": b.minX, "y": 1 - b.maxY, "w": b.width, "h": b.height])
}
let datos = try JSONSerialization.data(withJSONObject: salida, options: [])
print(String(data: datos, encoding: .utf8)!)
