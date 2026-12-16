package com.hotelsilenciodelcampo.sipro;

import android.content.SharedPreferences;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SecureSession")
public class SecureSessionPlugin extends Plugin {
    private SharedPreferences preferences() throws Exception {
        MasterKey key = new MasterKey.Builder(getContext()).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build();
        return EncryptedSharedPreferences.create(getContext(), "sipro_secure_session", key,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
    }

    @PluginMethod
    public void get(PluginCall call) {
        try { JSObject result = new JSObject(); result.put("value", preferences().getString(call.getString("key"), null)); call.resolve(result); }
        catch (Exception error) { call.reject("No se pudo leer la sesión segura.", error); }
    }

    @PluginMethod
    public void set(PluginCall call) {
        try { preferences().edit().putString(call.getString("key"), call.getString("value")).apply(); call.resolve(); }
        catch (Exception error) { call.reject("No se pudo guardar la sesión segura.", error); }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        try { preferences().edit().remove(call.getString("key")).apply(); call.resolve(); }
        catch (Exception error) { call.reject("No se pudo eliminar la sesión segura.", error); }
    }
}
