import { useState } from 'react';
import { useRoom, useRoomState } from '@/state/RoomContext';
import type { MicProblem } from '@/state/roomReducer';
import { hasPermission, PERMISSIONS } from '@/features/servers/permissionBits';
import { useOwnMic } from './micState';
import { useCallPublishRights } from './publishRights';
import { MIC_PROBLEM_LABEL } from './callText';

const MIC_PROBLEM_NOTICE = {
  'not-found': 'Nenhum microfone encontrado. Você está na chamada, mas ninguém te ouve. Conecte um microfone e ele será ativado sozinho.',
  denied: 'O navegador bloqueou o microfone. Você está na chamada, mas ninguém te ouve. Libere o microfone nas permissões do site e clique no botão do microfone.',
  unavailable: 'Não foi possível iniciar o microfone. Ele pode estar em uso por outro aplicativo. Você está na chamada, mas ninguém te ouve; clique no botão do microfone para tentar de novo.',
} as const;

/** What the call's controls show and do, for every place that draws them. */
export function useCallControls() {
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
      label: !canSpeak ? 'Você não tem permissão para falar neste canal' : micProblem ? MIC_PROBLEM_LABEL[micProblem] : !myMic.activated && !myMic.starting ? 'Ativar microfone' : myMic.muted ? 'Desmutar' : 'Mutar',
      toggle: () => {
        if (!canSpeak) return;
        if (myMic.starting) setPreferMuted(!preferMuted);
        else void (myMic.activated ? toggleMicMuted() : activateMic());
      },
    },
    deafen: {
      on: deafened,
      label: deafened ? 'Voltar a ouvir' : 'Parar de ouvir',
      toggle: toggleDeafened,
    },
    camera: {
      on: cameraOn,
      locked: !canStream && !cameraOn,
      label: !canStream ? 'Você não tem permissão para vídeo e tela neste canal' : cameraOn ? 'Parar câmera' : 'Ligar câmera',
      toggle: () => { if (canStream || cameraOn) void (cameraOn ? stopCamera() : startCamera()); },
    },
    share: {
      on: sharing,
      locked: !canStream && !sharing,
      label: !canStream ? 'Você não tem permissão para vídeo e tela neste canal' : sharing ? 'Parar compartilhamento' : 'Compartilhar tela',
      toggle: () => { if (canStream || sharing) void (sharing ? stopSharing() : startSharing()); },
    },
    fullscreen: {
      on: isCallFullscreen,
      label: isCallFullscreen ? 'Sair da tela cheia' : 'Tela cheia',
      toggle: () => void toggleCallFullscreen(),
    },
    soundboard: callConversation && canUseSoundboard ? { conversationId: callConversation.id, serverId: callChannel?.serverId ?? null } : null,
    leave: leaveCall,
    leaveLabel: 'Sair da chamada',
    reconnecting,
    shareError: state.shareError,
    dismissShareError: () => dispatch({ type: 'SET_SHARE_ERROR', message: null }),
    /** the notice about a missing or blocked microphone, until dismissed */
    micNotice: micProblem && micProblem !== dismissedMicProblem ? MIC_PROBLEM_NOTICE[micProblem] : null,
    dismissMicNotice: () => setDismissedMicProblem(micProblem),
  };
}
