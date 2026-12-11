package com.james530.musicapp.plugins;

import android.Manifest;
import android.app.Activity;
import android.content.ContentUris;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.Log;
import android.webkit.MimeTypeMap;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AudioPicker")
public class AudioPickerPlugin extends Plugin {

    private ActivityResultLauncher<Intent> filePickerLauncher;
    private ActivityResultLauncher<String> permissionLauncher;
    private PluginCall pendingCall;
    private PluginCall pendingPermissionCall;

    @Override
    public void load() {
        filePickerLauncher = getActivity().registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (pendingCall == null) return;
                if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                    handleResult(result.getData());
                } else if (result.getResultCode() == Activity.RESULT_CANCELED) {
                    pendingCall.resolve(new JSObject().put("files", new JSArray()));
                } else {
                    pendingCall.reject("File selection cancelled or failed");
                }
                pendingCall = null;
            }
        );
        permissionLauncher = getActivity().registerForActivityResult(
            new ActivityResultContracts.RequestPermission(),
            granted -> {
                if (pendingPermissionCall == null) return;
                if (granted) {
                    queryMediaStore(pendingPermissionCall);
                } else {
                    pendingPermissionCall.resolve(new JSObject().put("granted", false).put("files", new JSArray()));
                }
                pendingPermissionCall = null;
            }
        );
    }

    @PluginMethod
    public void pickAudioFiles(PluginCall call) {
        pendingCall = call;

        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("audio/*");
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"audio/mpeg", "audio/mp4", "audio/wav", "audio/flac", "audio/ogg"});

        Log.d("AudioPickerPlugin", "Launching picker: action=" + intent.getAction() +
              ", type=" + intent.getType() +
              ", EXTRA_ALLOW_MULTIPLE=" + intent.getBooleanExtra(Intent.EXTRA_ALLOW_MULTIPLE, false) +
              ", EXTRA_MIME_TYPES=" + java.util.Arrays.toString(intent.getStringArrayExtra(Intent.EXTRA_MIME_TYPES)));

        filePickerLauncher.launch(intent);
    }

    @PluginMethod
    public void discoverAudioFiles(PluginCall call) {
        if (hasAudioPermission()) {
            queryMediaStore(call);
            return;
        }
        pendingPermissionCall = call;
        permissionLauncher.launch(getAudioPermission());
    }

    // WebView fetch() cannot read MediaStore URIs, so the native side
    // reads the stream and hands the audio to JS as base64.
    @PluginMethod
    public void readAudioUri(PluginCall call) {
        String uriString = call.getString("uri");
        if (uriString == null) {
            call.reject("Missing uri");
            return;
        }
        try {
            Uri uri = Uri.parse(uriString);
            InputStream in = getActivity().getContentResolver().openInputStream(uri);
            if (in == null) {
                call.reject("Could not open: " + uriString);
                return;
            }
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[64 * 1024];
            int read;
            while ((read = in.read(chunk)) != -1) {
                buffer.write(chunk, 0, read);
            }
            in.close();
            String mimeType = getActivity().getContentResolver().getType(uri);
            if (mimeType == null) mimeType = "audio/mpeg";
            String data = Base64.encodeToString(buffer.toByteArray(), Base64.NO_WRAP);
            JSObject result = new JSObject();
            result.put("data", data);
            result.put("mimeType", mimeType);
            call.resolve(result);
        } catch (Exception e) {
            Log.e("AudioPickerPlugin", "readAudioUri failed: " + uriString, e);
            call.reject("Read failed: " + e.getMessage());
        }
    }

    private boolean hasAudioPermission() {
        return ContextCompat.checkSelfPermission(getActivity(), getAudioPermission())
            == PackageManager.PERMISSION_GRANTED;
    }

    private String getAudioPermission() {
        // Android 13+ uses READ_MEDIA_AUDIO; older versions use READ_EXTERNAL_STORAGE.
        return Build.VERSION.SDK_INT >= 33
            ? Manifest.permission.READ_MEDIA_AUDIO
            : Manifest.permission.READ_EXTERNAL_STORAGE;
    }

    private void queryMediaStore(PluginCall call) {
        JSArray files = new JSArray();
        String[] projection = {
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.SIZE,
            MediaStore.Audio.Media.DATE_MODIFIED
        };
        // Only music files in MP3/M4A containers.
        String selection = MediaStore.Audio.Media.IS_MUSIC + " != 0 AND " +
            MediaStore.Audio.Media.MIME_TYPE + " IN (?, ?)";
        String[] selectionArgs = {"audio/mpeg", "audio/mp4"};

        try (Cursor cursor = getActivity().getContentResolver().query(
                MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                projection, selection, selectionArgs,
                MediaStore.Audio.Media.TITLE + " COLLATE NOCASE ASC")) {
            int count = cursor != null ? cursor.getCount() : 0;
            Log.d("AudioPickerPlugin", "MediaStore query returned " + count + " tracks");
            if (cursor != null) {
                while (cursor.moveToNext()) {
                    JSObject track = new JSObject();
                    long id = cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID));
                    track.put("id", String.valueOf(id));
                    track.put("title", cursor.getString(cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)));
                    track.put("artist", cursor.getString(cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)));
                    track.put("album", cursor.getString(cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)));
                    track.put("duration", cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)));
                    track.put("name", cursor.getString(cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME)));
                    track.put("size", cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE)));
                    track.put("dateModified", cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_MODIFIED)));
                    Uri uri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);
                    track.put("uri", uri.toString());
                    files.put(track);
                }
            }
        } catch (Exception e) {
            Log.e("AudioPickerPlugin", "MediaStore query failed", e);
            call.reject("MediaStore query failed: " + e.getMessage());
            return;
        }

        call.resolve(new JSObject().put("granted", true).put("files", files));
    }

    private void handleResult(Intent data) {
        Log.d("AudioPickerPlugin", "Result received: data=" + data +
              ", getData()=" + data.getData() +
              ", getClipData()=" + data.getClipData() +
              (data.getClipData() != null ? ", clipCount=" + data.getClipData().getItemCount() : ""));

        JSArray files = new JSArray();

        if (data.getData() != null) {
            // Single file selected
            Uri uri = data.getData();
            getActivity().getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            files.put(createFileObject(uri));
        } else if (data.getClipData() != null) {
            // Multiple files selected
            for (int i = 0; i < data.getClipData().getItemCount(); i++) {
                Uri uri = data.getClipData().getItemAt(i).getUri();
                getActivity().getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                files.put(createFileObject(uri));
            }
        }

        JSObject result = new JSObject();
        result.put("files", files);
        pendingCall.resolve(result);
    }

    private JSObject createFileObject(Uri uri) {
        JSObject fileObj = new JSObject();
        String name = getFileName(uri);
        String mimeType = getMimeType(uri);
        long size = getFileSize(uri);

        fileObj.put("name", name);
        fileObj.put("type", mimeType);
        fileObj.put("size", size);
        fileObj.put("uri", uri.toString());

        return fileObj;
    }

    private String getFileName(Uri uri) {
        String name = null;
        try (Cursor cursor = getActivity().getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (nameIndex >= 0) {
                    name = cursor.getString(nameIndex);
                }
            }
        }
        return name != null ? name : "unknown";
    }

    private String getMimeType(Uri uri) {
        String type = getActivity().getContentResolver().getType(uri);
        if (type != null) return type;

        // Fallback: guess from extension
        String name = getFileName(uri);
        int dot = name.lastIndexOf('.');
        if (dot > 0) {
            String ext = name.substring(dot + 1).toLowerCase();
            String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            if (mime != null) return mime;
        }
        return "audio/*";
    }

    private long getFileSize(Uri uri) {
        long size = -1;
        try (Cursor cursor = getActivity().getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE);
                if (sizeIndex >= 0) {
                    size = cursor.getLong(sizeIndex);
                }
            }
        }
        return size;
    }
}