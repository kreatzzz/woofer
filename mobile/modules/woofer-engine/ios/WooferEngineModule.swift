import ExpoModulesCore

public final class WooferEngineModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WooferEngine")
    Events("onNews")

    Function("start") { (config: String) in
      Engine.shared.hears = { [weak self] news in self?.sendEvent("onNews", ["news": news]) }
      try Engine.shared.start(config)
    }

    Function("send") { (order: String) in Engine.shared.send(order) }

    // the sign-in sheet closes itself here.
    Function("comeBack") {}

    OnDestroy { Engine.shared.hears = nil }
  }
}
