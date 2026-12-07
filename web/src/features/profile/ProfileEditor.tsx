import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { Area } from 'react-easy-crop';
import { createPortal } from 'react-dom';

import { ImageCropDialog } from '@/shared/ImageCropDialog';
import { useRoom, useRoomState } from '@/state/RoomContext';
import { cn } from '@/shared/lib/utils';
import { DEFAULT_AVATAR_COLOR, normalizeAvatarColor } from '@/shared/Avatar';
import { UploadProgressModal } from '@/shared/UploadProgressModal';
import { formatMB } from '@/shared/lib/formatBytes';
import { AVATAR_MIME_TYPES, MAX_AVATAR_BYTES } from '@/shared/types/protocol';
import { Button } from '@/shared/ui/primitives/button';
import { ProfileCard } from './ProfileCard';
import { FLOATING_BAR_SLOT_CLASS, FloatingBar, FloatingBarSlotProvider, SAVED_BAR_MS } from '@/shared/FloatingBar';
import { BANNER_ASPECT_RATIO } from './profileBanner';
import { UnsavedProfileChangesDialog } from './UnsavedProfileChangesDialog';
import { describeProfileSaveError } from './useProfileUpdate';
import { formatProfileDate } from './useProfileDetails';
import type { useProfileDetails } from './useProfileDetails';
import { useProfileDraft, type ProfileDraftFields } from './useProfileDraft';
import type { DisplayStatus } from '@/features/status/statusDisplay';
import { useCustomStatusActions } from '@/features/status/useCustomStatusActions';
import type { CustomStatus, ProfileStyle } from '@/shared/types/protocol';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { BrushIcon } from '@/shared/ui/icons';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/primitives/tooltip';
import { useTurbo } from '@/features/turbo/useTurbo';
import { TURBO_NAME, getTurboRequest } from '@/features/turbo/turboText';
import { ProfileCustomizePanel } from './ProfileCustomizePanel';
import { THEME_HOLD, profileThemeProps, sameStyle } from './profileStyle';

function getEditorUploadFailed(translate = uiI18n.getFixedT(null, 'profile')) {
  return {
    avatar: translate('optionCouldNotUploadThePhoto'),
    banner: translate('optionFailedToSendBanner'),
  } as const;
}

function getEditorRemoveFailed(translate = uiI18n.getFixedT(null, 'profile')) {
  return {
    avatar: translate('optionUnableToRemovePhoto'),
    banner: translate('optionUnableToRemoveBanner'),
  } as const;
}

type ProfileCropTarget = { field: 'avatar' | 'banner'; file: File; src: string };

/** Says the profile shows a Turbo preview, with the way out and the way in. */
function TurboPreviewBar({ onExit }: { onExit: () => void }) {
  const { t: translateTurbo } = useTranslation('turbo');
  const { t: translateUi } = useTranslation('profile');
  return (
    <div role="region" aria-label={translateUi('priorToValue1', { value1: TURBO_NAME })} className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-border-strong bg-bg-floating/95 px-4 py-3 shadow-popover backdrop-blur-xl">
      <p className="min-w-0 flex-1 text-label text-text-secondary">{translateUi('youReLookingAtAPreviewOfHowYourProfileCould')} {TURBO_NAME}.</p>
      <div className="ml-auto flex gap-2">
        <Button type="button" variant="secondary" size="sm" className="touch-target relative" onClick={onExit}>{translateUi('exitPreview')}</Button>
        <span className="self-center text-label font-semibold">{getTurboRequest(translateTurbo)}</span>
      </div>
    </div>
  );
}

/** Answers whether the profile modal may close now; `false` means the editor
 * is asking about unsaved changes first and closes it itself once answered. */
export type LeaveGuard = () => boolean;

/** Your own profile modal, editable in place: the same layout everyone else
 * sees, with the name, bio, colour and images changed right where they show. */
export function ProfileEditor({ status, customStatus, details, onClose, registerLeaveGuard }: {
  status: DisplayStatus;
  customStatus: CustomStatus | null;
  details: ReturnType<typeof useProfileDetails>;
  onClose: () => void;
  /** hands the modal the check it runs before closing, and `null` on unmount */
  registerLeaveGuard: (guard: LeaveGuard | null) => void;
}) {
  const { t: translateUi } = useTranslation('profile');
  const { updateProfile, uploadProfileImage, removeProfileImage } = useRoom('updateProfile', 'uploadProfileImage', 'removeProfileImage');
  const state = useRoomState('me');
  const [avatar, setAvatar] = useState(state.me.avatar);
  const [avatarPoster, setAvatarPoster] = useState(state.me.avatarPoster);
  const [banner, setBanner] = useState(state.me.banner);
  const [bannerPoster, setBannerPoster] = useState(state.me.bannerPoster);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUploadProgress, setAvatarUploadProgress] = useState(0);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [bannerUploadProgress, setBannerUploadProgress] = useState(0);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);
  const [cropTarget, setCropTarget] = useState<ProfileCropTarget | null>(null);
  // the field whose picture is on its way: the crop dialog gives way to the
  // blocking upload modal as soon as the rect is confirmed
  const [activeUpload, setActiveUpload] = useState<'avatar' | 'banner' | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [customStatusError, setCustomStatusError] = useState<string | null>(null);
  const customStatusActions = useCustomStatusActions(setCustomStatusError);
  const turbo = useTurbo().active;
  // Without Turbo the theme and the name style can only be tried on: the preview shows them here and
  // nowhere else, and leaving it (or the profile) drops them. Nothing about it is ever saved.
  const [previewStyle, setPreviewStyle] = useState<ProfileStyle | null | undefined>(undefined);
  const previewing = !turbo && previewStyle !== undefined;
  // a wide screen gives the customization a column of its own, which folds away; a narrow one lists it under the card
  const wide = useMediaQuery('(min-width: 1024px)');
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const customizeColumn = wide && !panelCollapsed;
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const focusExpandButton = useRef(false);
  useEffect(() => {
    if (!panelCollapsed || !focusExpandButton.current) return;
    focusExpandButton.current = false;
    expandButtonRef.current?.focus();
  }, [panelCollapsed]);

  // Avatar and banner save immediately; text fields use the draft flow.
  const baseline = useMemo(() => ({
    displayName: state.me.displayName,
    avatarColor: normalizeAvatarColor(state.me.avatarColor) || DEFAULT_AVATAR_COLOR,
    bio: state.me.bio,
    profileStyle: state.me.profileStyle,
  }), [state.me.displayName, state.me.avatarColor, state.me.bio, state.me.profileStyle]);

  const { draft, setField, dirty, saveState, error: saveError, conflict, save, discard, applyIncoming } = useProfileDraft({
    baseline,
    save: ({ profileStyle, ...fields }) => updateProfile({
      avatar, avatarPoster, banner, bannerPoster,
      ...fields,
      // only a changed style goes, and only with Turbo (the server refuses a new one without it)
      ...(turbo && !sameStyle(profileStyle, baseline.profileStyle) ? { profileStyle } : {}),
    }),
  });
  // what the profile shows of the style: the draft with Turbo, the preview without
  const shownStyle = previewing ? previewStyle ?? null : turbo ? draft.profileStyle : state.me.profileStyle;
  const theme = profileThemeProps(shownStyle, THEME_HOLD.profile);
  function changeStyle(next: ProfileStyle | null) {
    if (turbo) edit('profileStyle', next);
    else setPreviewStyle(next);
  }
  const saving = saveState === 'saving';

  useEffect(() => {
    setAvatar(state.me.avatar);
    setAvatarPoster(state.me.avatarPoster);
  }, [state.me.avatar, state.me.avatarPoster]);
  useEffect(() => {
    setBanner(state.me.banner);
    setBannerPoster(state.me.bannerPoster);
  }, [state.me.banner, state.me.bannerPoster]);

  const [justSaved, setJustSaved] = useState(false);
  useEffect(() => {
    if (!justSaved) return;
    const timeout = window.setTimeout(() => setJustSaved(false), SAVED_BAR_MS);
    return () => window.clearTimeout(timeout);
  }, [justSaved]);
  // an edit made while the bar still confirms the last save is a new pending change: show it, and Save, at once
  function edit<K extends keyof ProfileDraftFields>(key: K, value: ProfileDraftFields[K]) {
    setJustSaved(false);
    setField(key, value);
  }

  // Closing the modal (Esc, the X, the backdrop) with a dirty draft asks
  // first instead of silently dropping it.
  useEffect(() => {
    registerLeaveGuard(() => {
      if (!dirty) return true;
      setConfirmClose(true);
      return false;
    });
    return () => registerLeaveGuard(null);
  }, [registerLeaveGuard, dirty]);

  async function handleSave() {
    try {
      await save();
      setJustSaved(true);
    } catch {
      // surfaced via `saveError` below — nothing else to do here
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    void handleSave();
  }

  async function handleSaveAndLeave() {
    try {
      if (dirty) await save();
    } catch {
      // dialog stays open, `saveError` shows why
      return;
    }
    setConfirmClose(false);
    onClose();
  }

  function handleDiscardAndLeave() {
    discard();
    setConfirmClose(false);
    onClose();
  }

  function handleFilePicked(field: 'avatar' | 'banner', e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const setError = field === 'avatar' ? setAvatarError : setBannerError;
    if (file.size > MAX_AVATAR_BYTES) {
      setError(translateUi('veryLargeFileMaximumValue1', { value1: formatMB(MAX_AVATAR_BYTES) }));
      return;
    }
    setError(null);
    setCropTarget({ field, file, src: URL.createObjectURL(file) });
  }

  function closeCropDialog() {
    if (cropTarget) URL.revokeObjectURL(cropTarget.src);
    setCropTarget(null);
  }

  async function handleCropConfirm(crop: Area) {
    if (!cropTarget) return;
    const target = cropTarget;
    const { field } = target;
    const setUploading = field === 'avatar' ? setUploadingAvatar : setUploadingBanner;
    const setProgress = field === 'avatar' ? setAvatarUploadProgress : setBannerUploadProgress;
    const setError = field === 'avatar' ? setAvatarError : setBannerError;
    setError(null);
    setProgress(0);
    setUploading(true);
    setActiveUpload(field);
    closeCropDialog();
    try {
      // Sends only avatar/avatarPoster (or banner/bannerPoster) — never the
      // profile draft, whatever it currently holds. The preview updates once
      // the server confirms it (via state.me, picked up by the sync effect
      // above), not from this call.
      await uploadProfileImage(field, target.file, crop, setProgress);
    } catch (err) {
      setError(describeProfileSaveError(err, getEditorUploadFailed(translateUi)[field]));
    } finally {
      setUploading(false);
      setActiveUpload(null);
    }
  }

  async function handleRemoveImage(field: 'avatar' | 'banner') {
    const setError = field === 'avatar' ? setAvatarError : setBannerError;
    setError(null);
    try {
      await removeProfileImage(field);
    } catch (err) {
      setError(describeProfileSaveError(err, getEditorRemoveFailed(translateUi)[field]));
    }
  }

  const showBar = dirty || saveState === 'saving' || saveState === 'error' || justSaved;

  // The save bar floats over the bottom of the modal, so the field whose edit
  // made it appear can end up underneath it. Scroll that field back above
  // the bar; the columns' scroll-margin leaves room for it.
  const lastTouchedRef = useRef<HTMLElement | null>(null);
  function rememberTouched(e: { target: EventTarget; currentTarget: EventTarget }) {
    // a popover (the colour picker) is portalled out of the form, but its events still bubble through it:
    // the field to bring back is the one in the form that opened it, not something in the popover
    if (e.target instanceof HTMLElement && e.currentTarget instanceof HTMLElement && e.currentTarget.contains(e.target)) lastTouchedRef.current = e.target;
  }
  useEffect(() => {
    if (showBar) lastTouchedRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [showBar]);

  const userId = state.me.userId;
  const [barSlot, setBarSlot] = useState<HTMLElement | null>(null);

  function customizeProps() {
    return {
      user: {
        id: userId ?? state.me.id ?? 'preview', displayName: draft.displayName || state.me.name, username: state.me.name,
        avatar, avatarColor: draft.avatarColor, banner,
      },
      avatarColor: draft.avatarColor,
      onAvatarColorChange: (value: string) => edit('avatarColor', value),
      style: shownStyle,
      onStyleChange: changeStyle,
      disabled: saving,
      turbo,
      previewing,
      onStartPreview: () => setPreviewStyle(previewStyle ?? null),
      onExitPreview: () => setPreviewStyle(undefined),
    };
  }

  return (
    <FloatingBarSlotProvider value={barSlot}>
      <form
        onSubmit={handleFormSubmit}
        onPointerDownCapture={rememberTouched}
        onFocusCapture={rememberTouched}
        className={cn(
          'scrollbar-none min-h-0 overflow-y-auto md:grid md:grid-cols-[minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:overflow-hidden',
          // the modal stops clipping on wide screens so the brush tab can hang outside it: the form rounds itself
          // instead. It stays unpositioned, so the tab's box is the modal and the form does not clip it either.
          'lg:rounded-[11px]',
          customizeColumn && 'lg:grid-cols-[16rem_minmax(0,1fr)]',
          (showBar || previewing) && 'pb-20 md:pb-0 [&_*]:scroll-mb-24',
          theme.className,
        )}
        style={theme.style}
        data-profile-customize={customizeColumn || undefined}
      >
        {wide && (panelCollapsed ? (
          // folded away, the column leaves only this tab, hanging off the modal's left edge as in Discord
          <Tooltip>
            <TooltipTrigger
              render={(
                <button
                  ref={expandButtonRef}
                  type="button"
                  aria-label={translateUi('customizeProfile')}
                  onClick={() => setPanelCollapsed(false)}
                  className="absolute top-4 right-full z-10 inline-flex size-9 items-center justify-center rounded-l-[10px] border border-r-0 border-border-default bg-bg-modal text-text-secondary transition-colors hover:text-text-primary focus-ring"
                />
              )}
            >
              <BrushIcon size={18} aria-hidden />
            </TooltipTrigger>
            <TooltipContent side="bottom">{translateUi('customizeProfile')}</TooltipContent>
          </Tooltip>
        ) : (
          <ProfileCustomizePanel
            className={cn('border-r border-border', (showBar || previewing) && '[&>div:first-child]:pb-24')}
            {...customizeProps()}
            onCollapse={() => {
              // the collapse button goes with the column: keep the keyboard where the column can come back from
              focusExpandButton.current = true;
              setPanelCollapsed(true);
            }}
          />
        ))}
        <div className={cn('scrollbar-none min-w-0 md:min-h-0 md:overflow-y-auto md:border-r md:border-border', (showBar || previewing) && 'md:pb-20')}>
          <ProfileCard
            bare
            user={{
              id: state.me.userId ?? state.me.id ?? 'preview',
              displayName: draft.displayName || state.me.name,
              username: state.me.name,
              avatar, avatarColor: draft.avatarColor, banner, bio: draft.bio,
              profileLinks: state.me.profileLinks,
              profileStyle: shownStyle,
            }}
            status={status}
            customStatus={customStatus}
            turboActive={turbo}
            onEditCustomStatus={() => { setCustomStatusError(null); customStatusActions.openEditor(); }}
            onClearCustomStatus={() => { setCustomStatusError(null); customStatusActions.clear(); }}
            onAvatarUpload={() => avatarFileInputRef.current?.click()}
            onAvatarRemove={() => void handleRemoveImage('avatar')}
            avatarUploading={uploadingAvatar}
            onBannerUpload={() => bannerFileInputRef.current?.click()}
            onBannerRemove={() => void handleRemoveImage('banner')}
            bannerUploading={uploadingBanner}
            onDisplayNameChange={(value) => edit('displayName', value)}
            onBioChange={(value) => edit('bio', value)}
            fieldsDisabled={saving}
            footer={(
              <div className="mt-5 flex flex-col gap-5">
                {conflict && dirty && (
                  <div className="flex flex-col items-start gap-2 rounded-lg border border-border-strong bg-bg-tertiary px-3 py-2.5 text-label text-text-secondary">
                    <span>{translateUi('thisProfileWasUpdatedElsewhereWhileYouWereEditing')}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={applyIncoming}>
                      <span>{translateUi('useSavedValues')}</span>
                    </Button>
                  </div>
                )}
                {avatarError && <p role="alert" className="text-label text-red-text">{avatarError}</p>}
                {bannerError && <p role="alert" className="text-label text-red-text">{bannerError}</p>}
                {customStatusError && <p role="alert" className="text-label text-red-text">{customStatusError}</p>}
                <dl className="grid grid-cols-2 gap-3 empty:hidden">
                  {details.details && (
                    <div>
                      <dt className="text-caption font-medium text-text-muted">{translateUi('memberSince')}</dt>
                      <dd className="mt-0.5 text-label text-text-secondary">{formatProfileDate(details.details.memberSince)}</dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
          />
          {!wide && <ProfileCustomizePanel className="border-t border-border" {...customizeProps()} />}
        </div>
        <input
          ref={avatarFileInputRef}
          aria-label={translateUi('selectProfilePhoto')}
          type="file"
          accept={AVATAR_MIME_TYPES.join(',')}
          hidden
          onChange={(e) => handleFilePicked('avatar', e)}
        />
        <input
          ref={bannerFileInputRef}
          aria-label={translateUi('selectBanner')}
          type="file"
          accept={AVATAR_MIME_TYPES.join(',')}
          hidden
          onChange={(e) => handleFilePicked('banner', e)}
        />

        <FloatingBar
          open={showBar}
          label={translateUi('saveProfileChanges')}
          status={saving ? 'saving' : saveState === 'error' ? 'error' : justSaved ? 'saved' : 'pending'}
          error={saveError}
          onReset={dirty ? discard : undefined}
        />
        {/* the preview's own bar, stacked with the save one when both wait: a preview is kept separate from the saved profile */}
        {previewing && barSlot && createPortal(<TurboPreviewBar onExit={() => setPreviewStyle(undefined)} />, barSlot)}
        {/* a phone's modal runs under the home indicator: the bars rest above it */}
        <div ref={setBarSlot} className={cn(FLOATING_BAR_SLOT_CLASS, 'bottom-[calc(1rem+var(--safe-bottom))] md:bottom-4')} />
      </form>

      {customStatusActions.dialog}

      <UnsavedProfileChangesDialog
        open={confirmClose}
        saving={saving}
        error={saveError}
        onContinueEditing={() => setConfirmClose(false)}
        onDiscardAndLeave={handleDiscardAndLeave}
        onSaveAndLeave={() => void handleSaveAndLeave()}
      />

      <ImageCropDialog
        open={!!cropTarget}
        imageSrc={cropTarget?.src ?? null}
        error={cropTarget?.field === 'banner' ? bannerError : avatarError}
        aspect={cropTarget?.field === 'banner' ? BANNER_ASPECT_RATIO : 1}
        cropShape={cropTarget?.field === 'banner' ? 'rect' : 'round'}
        title={cropTarget?.field === 'banner' ? 'Recortar banner' : translateUi('cropProfilePhoto')}
        onCancel={closeCropDialog}
        onConfirm={handleCropConfirm}
      />

      <UploadProgressModal
        open={!!activeUpload}
        title={activeUpload === 'banner' ? translateUi('sendingTheBanner') : translateUi('uploadingProfilePhoto')}
        progress={activeUpload === 'banner' ? bannerUploadProgress : avatarUploadProgress}
      />
    </FloatingBarSlotProvider>
  );
}
