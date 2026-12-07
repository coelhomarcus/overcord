import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useRoom, useRoomState } from '@/state/RoomContext';
import type { MicProblem } from '@/state/roomReducer';
import { hasPermission, PERMISSIONS } from '@/features/servers/permissionBits';
import { useOwnMic } from './micState';
import { useCallPublishRights } from './publishRights';
import { getMicProblemLabel } from './callText';

function getMicProblemNotice(translate = uiI18n.getFixedT(null, 'calls')) {
  return {
    'not-found': translate('optionNoMicrophonesFoundYouReOnTheCallButNoOne'),
    denied: translate('optionTheBrowserHasBlockedTheMicrophoneYouAreOnTheCall'),
    unavailable: translate('optionCouldNotStartTheMicrophoneItMayBeInUseBy'),
  } as const;
}

/** What the call's controls show and do, for every place that draws them. */
export function useCallControls() {
  const { t: translateUi } = useTranslation('calls');
  const {
    dispatch, startCamera, stopCamera, startSharing, stopSharing, activateMic, toggleMicMuted, deafened, toggleDeafened, preferMuted, setPreferMuted,
    leaveCall, reconnecting, isCallFullscreen, toggleCallFullscreen,
    activeCallConversationId, conversations, servers,
  } = useRoom('dispatch', 'startCamera', 'stopCamera', 'startSharing', 'stopSharing', 'activateMic', 'toggleMicMuted', 'deafened', 'toggleDeafened', 'preferMuted', 'setPreferMuted', 'leaveCall', 'reconnecting', 'isCallFullscreen', 'toggleCallFullscreen', 'activeCallConversationId', 'conversations', 'servers');
  const state = useRoomState('me', 'micProblem', 'shareError');
  // sounds come from any server the person may use the soundboard of, so a
  // DM call has one too; in a voice channel, the channel must allow it
  const callConversation = conversations.find((c) => c.id === activeCallConversationId);
  const callChannel = callConversation?.type === 'voice' ? callConversation : undefined;
  const hasSoundboards = servers.some((server) => hasPermission(server.permissions, PERMISSIONS.USE_SOUNDBOARD));
  // the server drops a play without USE_SOUNDBOARD there, so don't offer one
  const canUseSoundboard = callChannel
    ? callChannel.permissions === undefined || hasPermission(callChannel.permissions, PERMISSIONS.USE_SOUNDBOARD)
    : callConversation?.type === 'direct' && hasSoundboards;
  const myMic = useOwnMic();
  const cameraOn = state.me.cameraOn;
  const sharing = state.me.sharing;
  const micProblem = myMic.activated ? null : state.micProblem;
  // Dismissing hides this occurrence only: once the problem clears, the next
  // one (a later call, the mic unplugged again) has to show again.
  const [dismissedMicProblem, setDismissedMicProblem] = useState<MicProblem>(null);
  if (!micProblem && dismissedMicProblem) setDismissedMicProblem(null);
  const { canSpeak, canStream } = useCallPublishRights();

  return {
    mic: {
      muted: myMic.muted,
      locked: !canSpeak,
      problem: micProblem,
      label: !canSpeak ? translateUi('youCannotSpeakInThisChannel') : micProblem ? getMicProblemLabel(translateUi)[micProblem] : !myMic.activated && !myMic.starting ? translateUi('enableMicrophone') : myMic.muted ? 'Desmutar' : translateUi('mutar'),
      toggle: () => {
        if (!canSpeak) return;
        if (myMic.starting) setPreferMuted(!preferMuted);
        else void (myMic.activated ? toggleMicMuted() : activateMic());
      },
    },
    deafen: {
      on: deafened,
      label: deafened ? translateUi('rehearsing') : translateUi('stopListening'),
      toggle: toggleDeafened,
    },
    camera: {
      on: cameraOn,
      locked: !canStream && !cameraOn,
      label: !canStream ? translateUi('youCannotUseVideoOrShareYourScreenInThisChannel') : cameraOn ? translateUi('stopCamera') : translateUi('turnOnCamera'),
      toggle: () => { if (canStream || cameraOn) void (cameraOn ? stopCamera() : startCamera()); },
    },
    share: {
      on: sharing,
      locked: !canStream && !sharing,
      label: !canStream ? translateUi('youCannotUseVideoOrShareYourScreenInThisChannel') : sharing ? translateUi('stopSharing') : translateUi('shareScreen'),
      toggle: () => { if (canStream || sharing) void (sharing ? stopSharing() : startSharing()); },
    },
    fullscreen: {
      on: isCallFullscreen,
      label: isCallFullscreen ? translateUi('exitFullScreen') : translateUi('fullScreen'),
      toggle: () => void toggleCallFullscreen(),
    },
    soundboard: callConversation && canUseSoundboard ? { conversationId: callConversation.id, serverId: callChannel?.serverId ?? null } : null,
    leave: leaveCall,
    leaveLabel: translateUi('leaveCall'),
    reconnecting,
    shareError: state.shareError,
    dismissShareError: () => dispatch({ type: 'SET_SHARE_ERROR', message: null }),
    /** the notice about a missing or blocked microphone, until dismissed */
    micNotice: micProblem && micProblem !== dismissedMicProblem ? getMicProblemNotice(translateUi)[micProblem] : null,
    dismissMicNotice: () => setDismissedMicProblem(micProblem),
  };
}
