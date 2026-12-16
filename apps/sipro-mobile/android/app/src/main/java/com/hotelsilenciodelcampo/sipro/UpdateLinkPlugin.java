package com.hotelsilenciodelcampo.sipro;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "UpdateLink")
public class UpdateLinkPlugin extends Plugin {
    private static final String RELEASE = "https://github.com/RafitaUTN/SIPRO/releases/download/mobile-latest/SIPRO-Android.apk";
    private static final String LOCAL = "http://127.0.0.1:4179/SIPRO-Android.apk";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    private File updateFile() {
        return new File(new File(getContext().getCacheDir(), "updates"), "sipro-update.apk");
    }

    private long code(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    @SuppressWarnings("deprecation")
    private boolean verified(File file, int expected) {
        try {
            PackageManager manager = getContext().getPackageManager();
            PackageInfo installed = manager.getPackageInfo(getContext().getPackageName(), PackageManager.GET_SIGNATURES);
            PackageInfo archive = manager.getPackageArchiveInfo(file.getAbsolutePath(), PackageManager.GET_SIGNATURES);
            return archive != null && getContext().getPackageName().equals(archive.packageName)
                && code(archive) == expected && code(archive) > code(installed)
                && installed.signatures != null && archive.signatures != null
                && Arrays.equals(installed.signatures, archive.signatures);
        } catch (Exception ignored) { return false; }
    }

    @PluginMethod
    public void prepare(PluginCall call) {
        String address = call.getString("url", "");
        Integer expected = call.getInt("versionCode");
        boolean localAllowed = (getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
            || getContext().getResources().getBoolean(R.bool.sipro_local_updates);
        if (expected == null || expected < 1 || !(RELEASE.equals(address) || (localAllowed && LOCAL.equals(address)))) {
            call.reject("Actualización inválida."); return;
        }
        worker.execute(() -> {
            File file = updateFile();
            File temporary = new File(file.getParentFile(), "sipro-download.tmp");
            HttpURLConnection connection = null;
            try {
                if (!verified(file, expected)) {
                    if (!file.getParentFile().exists() && !file.getParentFile().mkdirs()) throw new Exception("No se pudo crear la carpeta.");
                    connection = (HttpURLConnection) new URL(address).openConnection();
                    connection.setConnectTimeout(15000);
                    connection.setReadTimeout(30000);
                    connection.setRequestProperty("User-Agent", "SIPRO-Android");
                    if (connection.getResponseCode() != 200) throw new Exception("Descarga no disponible.");
                    try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(temporary)) {
                        byte[] buffer = new byte[16384];
                        int count; long total = 0;
                        while ((count = input.read(buffer)) != -1) {
                            total += count;
                            if (total > 250L * 1024 * 1024) throw new Exception("Archivo demasiado grande.");
                            output.write(buffer, 0, count);
                        }
                    }
                    if (!verified(temporary, expected)) throw new Exception("La firma o versión del APK no coincide.");
                    if (file.exists() && !file.delete()) throw new Exception("No se pudo reemplazar el archivo.");
                    if (!temporary.renameTo(file)) throw new Exception("No se pudo guardar el APK.");
                }
                JSObject result = new JSObject(); result.put("ready", true); call.resolve(result);
            } catch (Exception error) {
                temporary.delete();
                call.reject("No se pudo preparar la actualización.", error);
            } finally { if (connection != null) connection.disconnect(); }
        });
    }

    @PluginMethod
    public void install(PluginCall call) {
        Integer expected = call.getInt("versionCode");
        if (expected == null || !verified(updateFile(), expected)) { call.reject("El APK no está verificado."); return; }
        getActivity().runOnUiThread(() -> {
            try {
                JSObject result = new JSObject();
                if (!getContext().getPackageManager().canRequestPackageInstalls()) {
                    result.put("permissionRequired", true);
                    if (Boolean.TRUE.equals(call.getBoolean("requestPermission", false))) {
                        getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getContext().getPackageName())));
                    }
                } else {
                    Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", updateFile());
                    Intent intent = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    getActivity().startActivity(intent);
                    result.put("permissionRequired", false);
                }
                call.resolve(result);
            } catch (Exception error) { call.reject("No se pudo abrir el instalador.", error); }
        });
    }
}
