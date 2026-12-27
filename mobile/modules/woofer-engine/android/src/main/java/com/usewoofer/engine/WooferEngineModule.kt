package com.usewoofer.engine

import android.content.Intent
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WooferEngineModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val hear: (String) -> Unit = { news -> sendEvent("onNews", mapOf("news" to news)) }

  override fun definition() = ModuleDefinition {
    Name("WooferEngine")
    Events("onNews")

    Function("start") { config: String ->
      Engine.interfaceHears = hear
      Engine.start(context, config)
    }

    Function("send") { order: String -> Engine.send(order) }

    // the sign-in page stands on the app's own stack, so opening the app
    // again closes it.
    Function("comeBack") {
      context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
        it.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        context.startActivity(it)
      }
      Unit
    }

    OnActivityEntersForeground { Engine.reconnect(context) }

    OnDestroy { if (Engine.interfaceHears === hear) Engine.interfaceHears = null }
  }
}
