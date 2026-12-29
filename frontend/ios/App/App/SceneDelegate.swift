import UIKit
import Capacitor
import AVFoundation

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

// Registriert die app-eigenen Plugins beim Start der WebView.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AsfitAudioPlugin())
    }
}

// Sprachmodus für das KI-Gespräch: Apples Echo-Unterdrückung (wie bei FaceTime) und Ton über den
// Lautsprecher statt leise über die Hörmuschel. Danach wird wieder auf normale Wiedergabe umgestellt.
@objc(AsfitAudioPlugin)
public class AsfitAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AsfitAudioPlugin"
    public let jsName = "AsfitAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "startVoiceChat", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopVoiceChat", returnType: CAPPluginReturnPromise),
    ]

    private var routeObserver: NSObjectProtocol?
    private var voiceActive = false

    // Ton immer über den Lautsprecher (laut), ausser Kopfhörer/Bluetooth sind verbunden
    private func forceSpeakerIfNeeded() {
        let session = AVAudioSession.sharedInstance()
        let outputs = session.currentRoute.outputs.map { $0.portType }
        if outputs.contains(.builtInReceiver) || outputs.isEmpty {
            try? session.overrideOutputAudioPort(.speaker)
        }
    }

    private func applyVoiceSession() throws {
        let session = AVAudioSession.sharedInstance()
        // Bereits richtig eingestellt (z. B. von der WebView beim Mikrofonstart)? Dann nur den Lautsprecher sichern.
        if session.category != .playAndRecord || session.mode != .voiceChat || !session.categoryOptions.contains(.defaultToSpeaker) {
            try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetooth, .allowBluetoothA2DP])
        }
        try session.setActive(true)
        forceSpeakerIfNeeded()
    }

    @objc func startVoiceChat(_ call: CAPPluginCall) {
        voiceActive = true
        do {
            try applyVoiceSession()
            // Die WebView stellt die Audio-Sitzung beim Start von Mikrofon und Wiedergabe teils selbst um
            // (dann leise über die Hörmuschel). Jede Routenänderung während des Gesprächs wird darum geprüft
            // und der Ton wieder auf den Lautsprecher gelegt.
            if routeObserver == nil {
                routeObserver = NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] _ in
                    guard let self = self, self.voiceActive else { return }
                    self.forceSpeakerIfNeeded()
                }
            }
            call.resolve(["ok": true])
        } catch {
            call.resolve(["ok": false, "error": error.localizedDescription])
        }
    }

    @objc func stopVoiceChat(_ call: CAPPluginCall) {
        voiceActive = false
        if let o = routeObserver {
            NotificationCenter.default.removeObserver(o)
            routeObserver = nil
        }
        let session = AVAudioSession.sharedInstance()
        do {
            try session.overrideOutputAudioPort(.none)
            try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        } catch {}
        call.resolve()
    }
}
