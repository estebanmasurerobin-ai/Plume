import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// « Apple » dans le choix de l'IA (Réglages de Plume) : le modèle d'Apple Intelligence sur l'appareil.
/// Demande iOS 26 / iPadOS 26 / macOS 26 et un appareil compatible avec Apple Intelligence activée.
enum AppleAI {
    @MainActor
    static func run(_ body: [String: Any], reply: @escaping @MainActor (Int, String, String?) -> Void) {
        let id = (body["id"] as? NSNumber)?.intValue ?? 0
        let prompt = (body["prompt"] as? String) ?? ""
        let wantsJSON = (body["json"] as? Bool) ?? false

        #if canImport(FoundationModels)
        if #available(iOS 26.0, macOS 26.0, *) {
            let model = SystemLanguageModel.default
            guard case .available = model.availability else {
                reply(id, "", "Apple Intelligence n'est pas disponible : vérifie qu'elle est activée dans Réglages › Apple Intelligence et Siri.")
                return
            }
            var instructions = "Tu es l'assistant d'écriture de l'app Plume. Réponds en français, sauf si on te demande une autre langue."
            if wantsJSON { instructions += " Réponds uniquement avec du JSON valide, sans texte autour." }
            let session = LanguageModelSession(instructions: instructions)
            Task { @MainActor in
                do {
                    let response = try await session.respond(to: prompt)
                    reply(id, response.content, nil)
                } catch {
                    reply(id, "", "Apple Intelligence : \(error.localizedDescription)")
                }
            }
            return
        }
        #endif
        reply(id, "", "Apple Intelligence demande iOS 26, iPadOS 26 ou macOS 26 sur un appareil compatible.")
    }
}
