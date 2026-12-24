import type { Song } from "../song";
import { showErrorToast, showSongToast } from "../stores/toast.svelte";
import { type AudioInterface, createAudio } from "./audio";
import type { SongRepository } from "./SongRepository";

export class AudioPlayer {
	private audio: AudioInterface;
	private song?: Song;
	public ready = $state(false);

	private nextAudio?: string;
	private nextSong?: Song;
	private transitioning = false;
	public nextReady = $state(false);

	public playing = $state(false);
	public duration = $state(0);
	public progress = $state(0);

	constructor(private songRepository: SongRepository) {
		this.audio = createAudio(songRepository);
		this.audio.autoplay = false;

		$effect.root(() => {
			$effect(() => {
				// play next song ends
				if (this.playing && this.progress >= this.audio.duration) {
					this.next();
				}
			});

			$effect(() => {
				const updatePlaying = () => {
					this.playing = !this.audio.paused;
				};

				this.audio.addEventListener("play", updatePlaying);
				this.audio.addEventListener("pause", updatePlaying);

				return () => {
					this.audio.removeEventListener("play", updatePlaying);
					this.audio.removeEventListener("pause", updatePlaying);
				};
			});

			$effect(() => {
				const updateDuration = () => {
					this.duration = this.audio.duration;
				};

				this.audio.addEventListener("durationchange", updateDuration);

				return () => {
					this.audio.removeEventListener("durationchange", updateDuration);
				};
			});

			$effect(() => {
				const updateProgress = () => {
					this.progress = this.audio.currentTime;
				};

				this.audio.addEventListener("timeupdate", updateProgress);

				return () => {
					this.audio.removeEventListener("timeupdate", updateProgress);
				};
			});
		});
	}

	private async loadAudio(url: string) {
		const response = await fetch(url);

		if (!response.ok) {
			throw new Error(`Unable to load audio (${response.status})`);
		}

		const blob = await response.blob();
		return window.URL.createObjectURL(blob);
	}

	private async loadNextSong() {
		this.nextReady = false;

		try {
			const song = await this.songRepository.getSong();
			const src = await this.loadAudio(song.songUrl);

			this.nextAudio = src;
			this.nextSong = song;
			this.nextReady = true;
		} catch {
			this.nextAudio = undefined;
			this.nextSong = undefined;
		}
	}

	public async loadSong() {
		this.ready = false;
		let src: string | undefined;

		try {
			const song = this.nextSong ?? (await this.songRepository.getSong());
			const audioSrc = this.nextAudio ?? (await this.loadAudio(song.songUrl));
			src = audioSrc;
			const previousSrc = this.audio.src;
			this.nextSong = undefined;
			this.nextAudio = undefined;
			this.nextReady = false;

			await new Promise<void>((resolve, reject) => {
				const cleanup = () => {
					this.audio.removeEventListener("canplay", handleCanPlay);
					this.audio.removeEventListener("error", handleError);
				};

				const handleCanPlay = () => {
					cleanup();
					this.song = song;
					this.ready = true;
					void this.loadNextSong();
					resolve();
				};

				const handleError = () => {
					cleanup();
					reject(new Error(`Unable to play audio: ${song.title}`));
				};

				this.audio.addEventListener("canplay", handleCanPlay, { once: true });
				this.audio.addEventListener("error", handleError, { once: true });
				this.audio.src = audioSrc;
				this.audio.load();
				if (previousSrc.startsWith("blob:")) {
					window.URL.revokeObjectURL(previousSrc);
				}
			});
		} catch {
			this.ready = false;
			this.playing = false;
			if (src?.startsWith("blob:")) {
				window.URL.revokeObjectURL(src);
			}
			showErrorToast();
		}
	}

	public async play() {
		if (!this.ready) {
			await this.loadSong();
		}
		if (!this.ready) return;

		try {
			await this.audio.play();
			showSongToast(this.song);
		} catch {
			this.playing = false;
			showErrorToast();
		}
	}

	public async resume() {
		try {
			await this.audio.play();
		} catch {
			this.playing = false;
			showErrorToast();
		}
	}

	public pause() {
		this.audio.pause();
	}

	public stop() {
		this.audio.pause();
		this.audio.currentTime = 0;

		this.ready = false;
	}

	public async next() {
		if (this.transitioning) return;

		this.transitioning = true;
		try {
			this.stop();
			await this.play();
		} finally {
			this.transitioning = false;
		}
	}

	public get volume() {
		return this.audio.volume;
	}

	public set volume(value: number) {
		this.audio.volume = value;
	}

	public mute() {
		this.audio.muted = true;
	}

	public unmute() {
		this.audio.muted = false;
	}

	public get muted() {
		return this.audio.muted;
	}
}
