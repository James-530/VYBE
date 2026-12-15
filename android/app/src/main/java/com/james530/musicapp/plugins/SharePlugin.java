package com.james530.musicapp.plugins;

import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import android.webkit.MimeTypeMap;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Share")
public class SharePlugin extends Plugin {

    @PluginMethod
    public void share(PluginCall call) {
        String title = call.getString("title", "Share library");
        String message = call.getString("message", "Check out this music library!");

        Intent shareIntent = new Intent(Intent.ACTION_SEND);
        shareIntent.setType("text/plain");
        shareIntent.putExtra(Intent.EXTRA_TITLE, title);
        shareIntent.putExtra(Intent.EXTRA_TEXT, message);

        try {
            getActivity().startActivity(Intent.createChooser(shareIntent, "Share via"));
            call.resolve();
        } catch (Exception e) {
            Log.e("SharePlugin", "Share failed", e);
            call.reject("Share failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void shareLibraryExport(PluginCall call) {
        String title = call.getString("title", "VYBE Library Export");
        String message = call.getString("message", "My VYBE music library export");
        String jsonData = call.getString("jsonData", "{}");
        String fileName = call.getString("fileName", "vybe-library-export.json");

        try {
            // Write JSON to a temporary file
            File tempFile = File.createTempFile("vybe-export-", ".json", getContext().getCacheDir());
            try (FileOutputStream fos = new FileOutputStream(tempFile)) {
                fos.write(jsonData.getBytes("UTF-8"));
            }

            // Create content URI for the file
            Uri fileUri = androidx.core.content.FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                tempFile
            );

            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType("application/json");
            shareIntent.putExtra(Intent.EXTRA_STREAM, fileUri);
            shareIntent.putExtra(Intent.EXTRA_TITLE, title);
            shareIntent.putExtra(Intent.EXTRA_TEXT, message);
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            try {
                getActivity().startActivity(Intent.createChooser(shareIntent, "Share library via"));
                call.resolve();
            } catch (Exception e) {
                Log.e("SharePlugin", "Share library export failed", e);
                call.reject("Share failed: " + e.getMessage());
            }
        } catch (IOException e) {
            Log.e("SharePlugin", "Failed to create temp file", e);
            call.reject("Failed to create export file: " + e.getMessage());
        }
    }
}