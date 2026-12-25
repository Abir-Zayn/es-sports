package expo.modules.passwordmanager

import android.os.Build
import android.view.autofill.AutofillManager
import androidx.credentials.CreatePasswordRequest
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetPasswordOption
import androidx.credentials.PasswordCredential
import androidx.credentials.exceptions.CreateCredentialException
import androidx.credentials.exceptions.GetCredentialException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Saves and reads logins with the phone's own password manager (Google Password Manager on most phones).
 * Android shows its sheet and asks the person each time; the app only sees the login they pick, and keeps no copy.
 */
class PasswordManagerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PasswordManager")

    // True when saved. False when the person said no or the phone has no password manager.
    AsyncFunction("save") Coroutine { email: String, password: String ->
      val activity = appContext.currentActivity ?: return@Coroutine false
      // Autofill would otherwise offer to save the same login a second time.
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        activity.getSystemService(AutofillManager::class.java)?.cancel()
      }
      try {
        CredentialManager.create(activity).createCredential(activity, CreatePasswordRequest(email, password))
        true
      } catch (_: CreateCredentialException) {
        false
      }
    }

    // The login the person picked, or null when they closed the sheet or have none saved.
    AsyncFunction("pick") Coroutine { ->
      val activity = appContext.currentActivity ?: return@Coroutine null
      try {
        val request = GetCredentialRequest(listOf(GetPasswordOption()), preferImmediatelyAvailableCredentials = true)
        val login = CredentialManager.create(activity).getCredential(activity, request).credential as? PasswordCredential
        login?.let { mapOf("email" to it.id, "password" to it.password) }
      } catch (_: GetCredentialException) {
        null
      }
    }
  }
}
