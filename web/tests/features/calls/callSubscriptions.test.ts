import { describe, expect, it } from 'vitest';
import { RoomEvent, Track } from 'livekit-client';
import { createCallSubscriptions } from '@/features/calls/callSubscriptions';
import { screenShareId, screenTrackName } from '@/features/calls/screenSharePublication';
import { fakeCallMediaRoom, fakePublication } from '@tests/fixtures/callMediaFixture';

const firstCapture = '15d60604-14bc-4f23-a516-871967dac21c';
const secondCapture = '15d60604-14bc-4f23-a516-871967dac21d';

function video(sid: string, captureId = firstCapture) {
  return fakePublication(Track.Source.ScreenShare, sid, { name: screenTrackName(captureId, 'video') });
}

function audio(sid: string, captureId = firstCapture) {
  return fakePublication(Track.Source.ScreenShareAudio, sid, { name: screenTrackName(captureId, 'audio') });
}

function setup() {
  const fixture = fakeCallMediaRoom();
  const subscriptions = createCallSubscriptions(fixture.room);
  subscriptions.beginCall('voice-room');
  subscriptions.listen();
  return { ...fixture, subscriptions };
}

describe('call subscriptions', () => {
  it('receives existing and late microphones, cameras and screens without a click', () => {
    const { addRemote, publish, emit } = setup();
    const sender = addRemote('sender');
    const mic = fakePublication(Track.Source.Microphone, 'mic');
    const cam = fakePublication(Track.Source.Camera, 'cam');
    const screen = video('screen');
    const sound = audio('sound');
    sender.publications.set(mic.source, mic);
    sender.publications.set(screen.source, screen);
    emit(RoomEvent.SignalConnected);
    publish(sender, cam);
    publish(sender, sound);
    emit(RoomEvent.Connected);

    expect(mic.setSubscribed).toHaveBeenCalledExactlyOnceWith(true);
    expect(cam.setSubscribed).toHaveBeenCalledExactlyOnceWith(true);
    expect(screen.setSubscribed).toHaveBeenCalledExactlyOnceWith(true);
    expect(sound.setSubscribed).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('stops one stream independently and watches a new share again', () => {
    const { addRemote, publish, unpublish, subscriptions } = setup();
    const anna = addRemote('anna');
    const bob = addRemote('bob');
    const annaVideo = video('a-video');
    const annaAudio = audio('a-audio');
    const bobVideo = video('b-video', secondCapture);
    const bobAudio = audio('b-audio', secondCapture);
    publish(anna, annaAudio);
    publish(anna, annaVideo);
    publish(bob, bobVideo);
    publish(bob, bobAudio);

    expect([annaVideo, annaAudio, bobVideo, bobAudio].map((pub) => pub.isDesired)).toEqual([true, true, true, true]);
    subscriptions.setWatching(anna.identity, screenShareId(annaVideo), false);
    expect([annaVideo, annaAudio, bobVideo, bobAudio].map((pub) => pub.isDesired)).toEqual([false, false, true, true]);
    expect(subscriptions.screenState(anna.identity, screenShareId(annaVideo))).toBe('stopped');

    subscriptions.setWatching(bob.identity, screenShareId(bobVideo), false);
    unpublish(bob, bobVideo);
    expect(bobAudio.isDesired).toBe(false);
    const replacement = video('b-video-new');
    publish(bob, replacement);
    expect(replacement.isDesired).toBe(true);
    expect(bobAudio.isDesired).toBe(false);

    subscriptions.setWatching(anna.identity, screenShareId(annaVideo), true);
    expect([annaVideo, annaAudio].map((pub) => pub.isDesired)).toEqual([true, true]);
  });

  it('keeps a stopped capture stopped across LiveKit reconnects', () => {
    const { addRemote, publish, unpublish, emit, subscriptions } = setup();
    const sender = addRemote('sender');
    const old = video('before');
    publish(sender, old);
    subscriptions.setWatching(sender.identity, screenShareId(old), false);
    unpublish(sender, old);

    const restored = video('after');
    const sound = audio('after-audio');
    const camera = fakePublication(Track.Source.Camera, 'after-camera');
    const mic = fakePublication(Track.Source.Microphone, 'after-mic');
    for (const pub of [restored, sound, camera, mic]) sender.publications.set(pub.source, pub);
    const untouched = addRemote('untouched');
    const untouchedScreen = video('other', secondCapture);
    untouched.publications.set(untouchedScreen.source, untouchedScreen);
    emit(RoomEvent.Reconnected);

    expect([restored, sound, camera, mic].map((pub) => pub.isDesired)).toEqual([false, false, true, true]);
    expect(untouchedScreen.isDesired).toBe(true);
    subscriptions.endCall();
    expect([restored, sound, untouchedScreen].some((pub) => pub.isDesired)).toBe(false);
    subscriptions.beginCall('voice-room');
    emit(RoomEvent.Connected);
    expect([restored, sound, untouchedScreen].every((pub) => pub.isDesired)).toBe(true);
  });

  it('ignores a stale choice and resets a stop for a new legacy publication SID', () => {
    const { addRemote, publish, subscriptions } = setup();
    const sender = addRemote('sender');
    const old = fakePublication(Track.Source.ScreenShare, 'old');
    const sound = fakePublication(Track.Source.ScreenShareAudio, 'sound');
    publish(sender, old);
    publish(sender, sound);
    subscriptions.setWatching(sender.identity, screenShareId(old), false);
    expect(old.isDesired).toBe(false);
    subscriptions.watchFromCall('other-call', sender.identity);
    expect(old.isDesired).toBe(false);
    subscriptions.watchFromCall('voice-room', sender.identity);
    expect(old.isDesired).toBe(true);
    expect(sound.isDesired).toBe(true);
    subscriptions.setWatching(sender.identity, screenShareId(old), false);
    const replacement = fakePublication(Track.Source.ScreenShare, 'new');
    publish(sender, replacement);
    expect(replacement.isDesired).toBe(true);
    subscriptions.setWatching(sender.identity, screenShareId(old), false);
    expect(replacement.isDesired).toBe(true);
  });

  it('withdraws the paired audio and permits retry if the video subscription fails', () => {
    const { addRemote, publish, emit, subscriptions } = setup();
    const sender = addRemote('sender');
    const screen = video('screen');
    const sound = audio('audio');
    publish(sender, screen);
    publish(sender, sound);
    emit(RoomEvent.TrackSubscriptionFailed, screen.trackSid, sender);
    expect(subscriptions.screenState(sender.identity, screenShareId(screen))).toBe('failed');
    expect(screen.isDesired).toBe(false);
    expect(sound.isDesired).toBe(false);
    subscriptions.setWatching(sender.identity, screenShareId(screen), true);
    expect(screen.isDesired).toBe(true);
    expect(sound.isDesired).toBe(true);
  });
});
