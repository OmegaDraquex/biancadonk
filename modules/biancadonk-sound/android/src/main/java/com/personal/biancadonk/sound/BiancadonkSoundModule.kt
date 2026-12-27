package com.personal.biancadonk.sound

import android.media.AudioAttributes
import android.media.SoundPool
import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Collections

class BiancadonkSoundModule : Module() {
  private val lock = Any()
  private var soundPool: SoundPool? = null
  private val soundIds = HashMap<String, Int>()
  private val loadedIds: MutableSet<Int> = Collections.synchronizedSet(HashSet())

  private fun ensureInitialized(): Boolean {
    synchronized(lock) {
      if (soundPool != null) return true
      val ctx = appContext.reactContext?.applicationContext ?: appContext.reactContext ?: run {
        Log.w(TAG, "ensureInitialized failed: reactContext is null")
        return false
      }

      val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_GAME)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

      val pool = SoundPool.Builder()
        .setMaxStreams(6)
        .setAudioAttributes(attrs)
        .build()

      val rawMap = mapOf(
        "note_0" to R.raw.bd_note_0,
        "note_1" to R.raw.bd_note_1,
        "note_2" to R.raw.bd_note_2,
        "note_3" to R.raw.bd_note_3,
        "note_4" to R.raw.bd_note_4,
        "note_5" to R.raw.bd_note_5,
        "note_6" to R.raw.bd_note_6,
        "note_7" to R.raw.bd_note_7,
        "note_8" to R.raw.bd_note_8,
        "note_9" to R.raw.bd_note_9,
        "note_10" to R.raw.bd_note_10,
        "note_11" to R.raw.bd_note_11,
        "blitz" to R.raw.bd_blitz,
        "capsule" to R.raw.bd_capsule,
        "miss" to R.raw.bd_miss
      )

      pool.setOnLoadCompleteListener { _, sampleId, status ->
        if (status == 0) {
          loadedIds.add(sampleId)
        }
        Log.i(TAG, "loaded sampleId=$sampleId status=$status (${loadedIds.size}/${soundIds.size})")
      }

      soundIds.clear()
      loadedIds.clear()
      for ((key, resId) in rawMap) {
        val sampleId = pool.load(ctx, resId, 1)
        soundIds[key] = sampleId
      }

      soundPool = pool
      Log.i(TAG, "initialized SoundPool with ${soundIds.size} sounds (USAGE_GAME / CONTENT_TYPE_SONIFICATION)")
      return true
    }
  }

  private fun currentStatus(): Map<String, Any> = synchronized(lock) {
    mapOf(
      "initialized" to (soundPool != null),
      "total" to soundIds.size,
      "loaded" to loadedIds.size
    )
  }

  override fun definition() = ModuleDefinition {
    Name("BiancadonkSound")

    Function("preload") {
      ensureInitialized()
      currentStatus()
    }

    Function("play") { key: String, volume: Double ->
      if (!ensureInitialized()) return@Function 0
      val pool: SoundPool
      val soundId: Int
      synchronized(lock) {
        pool = soundPool ?: return@Function 0
        soundId = soundIds[key] ?: run {
          Log.w(TAG, "play unknown key=$key")
          return@Function 0
        }
      }
      val vol = volume.toFloat().coerceIn(0f, 1f)
      val rate = if (key.startsWith("note_")) {
        0.988f + kotlin.random.Random.nextFloat() * 0.024f
      } else {
        1.0f
      }
      val streamId = pool.play(soundId, vol, vol, 1, 0, rate)
      Log.i(TAG, "play key=$key soundId=$soundId loaded=${loadedIds.contains(soundId)} rate=$rate streamId=$streamId")
      streamId
    }

    Function("getStatus") {
      currentStatus()
    }

    OnDestroy {
      synchronized(lock) {
        try {
          soundPool?.release()
        } catch (t: Throwable) {
          Log.w(TAG, "error releasing SoundPool", t)
        }
        soundPool = null
        soundIds.clear()
        loadedIds.clear()
      }
    }
  }

  companion object {
    private const val TAG = "BiancadonkSound"
  }
}
