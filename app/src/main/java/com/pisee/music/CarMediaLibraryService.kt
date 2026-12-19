package com.pisee.music

import android.content.ContentUris
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.core.content.ContextCompat
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.LibraryResult
import androidx.media3.session.MediaLibraryService
import androidx.media3.session.MediaLibraryService.LibraryParams
import androidx.media3.session.MediaSession
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

/**
 * Exposes the music files already stored on the phone to Android Auto.
 * This library is deliberately separate from the GeckoView YouTube Music stream.
 */
@UnstableApi
class CarMediaLibraryService : MediaLibraryService() {

    private lateinit var player: ExoPlayer
    private var librarySession: MediaLibrarySession? = null

    private val libraryCallback = object : MediaLibrarySession.Callback {
        override fun onGetLibraryRoot(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<MediaItem>> {
            return Futures.immediateFuture(LibraryResult.ofItem(rootItem(), params))
        }

        override fun onGetChildren(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            parentId: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> {
            val items = when {
                parentId == ROOT_ID -> listOf(
                    categoryItem(SONGS_ID, "Semua lagu", MediaMetadata.FOLDER_TYPE_TITLES),
                    categoryItem(ALBUMS_ID, "Album", MediaMetadata.FOLDER_TYPE_ALBUMS),
                    categoryItem(ARTISTS_ID, "Artis", MediaMetadata.FOLDER_TYPE_ARTISTS)
                )
                parentId == SONGS_ID -> querySongs()
                parentId == ALBUMS_ID -> queryAlbums()
                parentId == ARTISTS_ID -> queryArtists()
                parentId.startsWith(ALBUM_PREFIX) -> querySongs(
                    "${MediaStore.Audio.Media.ALBUM_ID}=?",
                    arrayOf(parentId.removePrefix(ALBUM_PREFIX))
                )
                parentId.startsWith(ARTIST_PREFIX) -> querySongs(
                    "${MediaStore.Audio.Media.ARTIST_ID}=?",
                    arrayOf(parentId.removePrefix(ARTIST_PREFIX))
                )
                else -> emptyList()
            }
            val safePageSize = pageSize.coerceIn(1, MAX_PAGE_SIZE)
            val start = (page.toLong() * safePageSize).coerceAtMost(items.size.toLong()).toInt()
            val end = (start + safePageSize).coerceAtMost(items.size)
            val pageItems = ImmutableList.copyOf(items.subList(start, end))
            return Futures.immediateFuture(LibraryResult.ofItemList(pageItems, params))
        }

        override fun onSearch(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            query: String,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<Void>> {
            val count = searchSongs(query).size
            session.notifySearchResultChanged(browser, query, count, params)
            return Futures.immediateFuture(LibraryResult.ofVoid(params))
        }

        override fun onGetSearchResult(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            query: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> {
            val items = searchSongs(query)
            val safePageSize = pageSize.coerceIn(1, MAX_PAGE_SIZE)
            val start = (page.toLong() * safePageSize).coerceAtMost(items.size.toLong()).toInt()
            val end = (start + safePageSize).coerceAtMost(items.size)
            return Futures.immediateFuture(
                LibraryResult.ofItemList(ImmutableList.copyOf(items.subList(start, end)), params)
            )
        }

        override fun onGetItem(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            mediaId: String
        ): ListenableFuture<LibraryResult<MediaItem>> {
            val item = when {
                mediaId == ROOT_ID -> rootItem()
                mediaId == SONGS_ID -> categoryItem(SONGS_ID, "Semua lagu", MediaMetadata.FOLDER_TYPE_TITLES)
                mediaId == ALBUMS_ID -> categoryItem(ALBUMS_ID, "Album", MediaMetadata.FOLDER_TYPE_ALBUMS)
                mediaId == ARTISTS_ID -> categoryItem(ARTISTS_ID, "Artis", MediaMetadata.FOLDER_TYPE_ARTISTS)
                mediaId.startsWith(ALBUM_PREFIX) -> queryAlbums().firstOrNull { it.mediaId == mediaId }
                mediaId.startsWith(ARTIST_PREFIX) -> queryArtists().firstOrNull { it.mediaId == mediaId }
                mediaId.startsWith(SONG_PREFIX) -> {
                    val id = mediaId.removePrefix(SONG_PREFIX)
                    querySongs("${MediaStore.Audio.Media._ID}=?", arrayOf(id)).firstOrNull()
                }
                else -> null
            } ?: rootItem()
            return Futures.immediateFuture(LibraryResult.ofItem(item, null))
        }
    }

    override fun onCreate() {
        super.onCreate()
        player = ExoPlayer.Builder(this).build()
        player.setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                .build(),
            true
        )
        librarySession = MediaLibrarySession.Builder(this, player, libraryCallback).build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaLibrarySession? = librarySession

    override fun onDestroy() {
        librarySession?.release()
        if (::player.isInitialized) player.release()
        librarySession = null
        super.onDestroy()
    }

    private fun hasAudioPermission(): Boolean {
        val permission = if (Build.VERSION.SDK_INT >= 33) {
            android.Manifest.permission.READ_MEDIA_AUDIO
        } else {
            android.Manifest.permission.READ_EXTERNAL_STORAGE
        }
        return ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED
    }

    private fun rootItem(): MediaItem = MediaItem.Builder()
        .setMediaId(ROOT_ID)
        .setMediaMetadata(
            MediaMetadata.Builder()
                .setTitle("Pisee Music")
                .setSubtitle("Musik di perangkat")
                .setIsBrowsable(true)
                .setIsPlayable(false)
                .setFolderType(MediaMetadata.FOLDER_TYPE_MIXED)
                .build()
        )
        .build()

    private fun categoryItem(id: String, title: String, folderType: Int): MediaItem = MediaItem.Builder()
        .setMediaId(id)
        .setMediaMetadata(
            MediaMetadata.Builder()
                .setTitle(title)
                .setIsBrowsable(true)
                .setIsPlayable(false)
                .setFolderType(folderType)
                .build()
        )
        .build()

    private fun querySongs(selection: String? = null, selectionArgs: Array<String>? = null): List<MediaItem> {
        if (!hasAudioPermission()) return emptyList()
        val projection = arrayOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.ALBUM_ID,
            MediaStore.Audio.Media.DURATION
        )
        val baseSelection = "${MediaStore.Audio.Media.IS_MUSIC}!=0"
        val finalSelection = if (selection.isNullOrBlank()) baseSelection else "$baseSelection AND ($selection)"
        val result = mutableListOf<MediaItem>()
        contentResolver.query(
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
            projection,
            finalSelection,
            selectionArgs,
            "${MediaStore.Audio.Media.TITLE} COLLATE NOCASE ASC"
        )?.use { cursor ->
            val idColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
            val titleColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
            val artistColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
            val albumColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)
            val albumIdColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID)
            val durationColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)
            while (cursor.moveToNext()) {
                val id = cursor.getLong(idColumn)
                val title = cursor.getString(titleColumn).orEmpty().ifBlank { "Lagu tanpa judul" }
                val artist = cursor.getString(artistColumn).orEmpty().ifBlank { "Artis tidak diketahui" }
                val album = cursor.getString(albumColumn).orEmpty()
                val albumId = cursor.getLong(albumIdColumn)
                val duration = cursor.getLong(durationColumn)
                val uri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id)
                val artwork = if (albumId > 0) {
                    ContentUris.withAppendedId(ALBUM_ART_URI, albumId)
                } else null
                val metadata = MediaMetadata.Builder()
                    .setTitle(title)
                    .setArtist(artist)
                    .setAlbumTitle(album)
                    .setDurationMs(duration)
                    .setMediaType(MediaMetadata.MEDIA_TYPE_MUSIC)
                    .setIsBrowsable(false)
                    .setIsPlayable(true)
                if (artwork != null) metadata.setArtworkUri(artwork)
                result.add(
                    MediaItem.Builder()
                        .setMediaId("$SONG_PREFIX$id")
                        .setUri(uri)
                        .setMediaMetadata(metadata.build())
                        .build()
                )
            }
        }
        return result
    }

    private fun searchSongs(query: String): List<MediaItem> {
        val needle = query.trim()
        if (needle.isEmpty()) return emptyList()
        return querySongs().filter { item ->
            val metadata = item.mediaMetadata
            listOf(
                metadata.title,
                metadata.artist,
                metadata.albumTitle
            ).any { value -> value?.contains(needle, ignoreCase = true) == true }
        }
    }

    private fun queryAlbums(): List<MediaItem> {
        if (!hasAudioPermission()) return emptyList()
        val projection = arrayOf(
            MediaStore.Audio.Albums._ID,
            MediaStore.Audio.Albums.ALBUM,
            MediaStore.Audio.Albums.ARTIST
        )
        val result = mutableListOf<MediaItem>()
        contentResolver.query(
            MediaStore.Audio.Albums.EXTERNAL_CONTENT_URI,
            projection,
            null,
            null,
            "${MediaStore.Audio.Albums.ALBUM} COLLATE NOCASE ASC"
        )?.use { cursor ->
            val idColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Albums._ID)
            val albumColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Albums.ALBUM)
            val artistColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Albums.ARTIST)
            while (cursor.moveToNext()) {
                val id = cursor.getLong(idColumn)
                val album = cursor.getString(albumColumn).orEmpty().ifBlank { "Album tanpa judul" }
                val artist = cursor.getString(artistColumn).orEmpty()
                val meta = MediaMetadata.Builder()
                    .setTitle(album)
                    .setArtist(artist)
                    .setIsBrowsable(true)
                    .setIsPlayable(false)
                    .setFolderType(MediaMetadata.FOLDER_TYPE_ALBUMS)
                    .setArtworkUri(ContentUris.withAppendedId(ALBUM_ART_URI, id))
                    .build()
                result.add(MediaItem.Builder().setMediaId("$ALBUM_PREFIX$id").setMediaMetadata(meta).build())
            }
        }
        return result
    }

    private fun queryArtists(): List<MediaItem> {
        if (!hasAudioPermission()) return emptyList()
        val projection = arrayOf(MediaStore.Audio.Artists._ID, MediaStore.Audio.Artists.ARTIST)
        val result = mutableListOf<MediaItem>()
        contentResolver.query(
            MediaStore.Audio.Artists.EXTERNAL_CONTENT_URI,
            projection,
            null,
            null,
            "${MediaStore.Audio.Artists.ARTIST} COLLATE NOCASE ASC"
        )?.use { cursor ->
            val idColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Artists._ID)
            val nameColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Artists.ARTIST)
            while (cursor.moveToNext()) {
                val id = cursor.getLong(idColumn)
                val artist = cursor.getString(nameColumn).orEmpty().ifBlank { "Artis tidak diketahui" }
                val meta = MediaMetadata.Builder()
                    .setTitle(artist)
                    .setIsBrowsable(true)
                    .setIsPlayable(false)
                    .setFolderType(MediaMetadata.FOLDER_TYPE_ARTISTS)
                    .build()
                result.add(MediaItem.Builder().setMediaId("$ARTIST_PREFIX$id").setMediaMetadata(meta).build())
            }
        }
        return result
    }

    companion object {
        private const val ROOT_ID = "pisee-root"
        private const val SONGS_ID = "pisee-songs"
        private const val ALBUMS_ID = "pisee-albums"
        private const val ARTISTS_ID = "pisee-artists"
        private const val SONG_PREFIX = "song:"
        private const val ALBUM_PREFIX = "album:"
        private const val ARTIST_PREFIX = "artist:"
        private const val MAX_PAGE_SIZE = 500
        private val ALBUM_ART_URI: Uri = Uri.parse("content://media/external/audio/albumart")
    }
}
