import { i18n as uiI18n } from '@/shared/i18n';
import { ApiError } from '@/shared/api/transport';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { describeApiError } from '@/shared/api/errorText';

export const REASON_MIN = 3;
export const REASON_MAX = 500;

/** Mirrors the server's normalizeReason: whitespace runs collapse to one space, so
 * what the form validates is what the server will accept (and store). */
export function normalizeReasonText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

/** The server refused because the entity is no longer in the state the admin was
 * looking at (409), or is gone (404): what is on screen is out of date. */
export function isStaleStateError(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  return status === 409 || status === 404;
}

export function describeAdminError(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case ERROR_CODES.reason_required: return uiI18n.t('adminUi:tellTheReasonToCharacters');
      case ERROR_CODES.self_action: return uiI18n.t('adminUi:youCanTDoThatOnYourOwnAccount');
      case ERROR_CODES.last_admin: return uiI18n.t('adminUi:thisAccountIsTheLastActiveAdministrator');
      case ERROR_CODES.confirmation_mismatch: return uiI18n.t('adminUi:confirmationDoesnTMatch');
      case ERROR_CODES.already_admin: return uiI18n.t('adminUi:thisAccountIsAlreadyAnAdministrator');
      case ERROR_CODES.not_admin: return uiI18n.t('adminUi:thisAccountIsNotAnAdministrator');
      case ERROR_CODES.target_inactive: return uiI18n.t('adminUi:onlyAnActiveAccountCanBecomeAnAdministrator');
      case ERROR_CODES.already_suspended: return uiI18n.t('adminUi:itWasAlreadySuspendedTheStateChangedBeforeItsActionThe');
      case ERROR_CODES.not_suspended: return uiI18n.t('adminUi:itWasAlreadyActiveTheStateChangedBeforeItsActionThe');
      case ERROR_CODES.already_closed: return uiI18n.t('adminUi:thisComplaintHasAlreadyBeenTerminatedBySomeoneElse');
      case ERROR_CODES.not_open: return uiI18n.t('adminUi:thisComplaintIsAlreadyUnderReviewAndTheDataHasBeen');
      case ERROR_CODES.invalid_action: return uiI18n.t('adminUi:thisActionDoesNotApplyToThisTypeOfComplaint');
      case ERROR_CODES.action_failed: return uiI18n.t('adminUi:unableToApplyTheActionSoTheComplaintRemainsOpenCheck');
      case ERROR_CODES.backup_running: return uiI18n.t('adminUi:anotherBackupIsBeingDownloaded');
      case ERROR_CODES.backup_link_expired: return uiI18n.t('adminUi:theBackupLinkExpiredBeforeTheDownloadStartedTryAgain');
      case ERROR_CODES.backup_unavailable: return uiI18n.t('adminUi:theServerDoesNotHavePgDumpInstalledItCannotGenerate');
      case ERROR_CODES.not_member: return uiI18n.t('adminUi:thisAccountIsNoLongerAMemberOfTheServerThe');
      case ERROR_CODES.admin_confirmation_required: return uiI18n.t('adminUi:toActOnAnotherAdministratorCheckWithYourPasswordAndCode');
      case ERROR_CODES.forbidden: return uiI18n.t('adminUi:youDonTHaveAdministratorSPermissionAnymore');
      case ERROR_CODES.rate_limited: return uiI18n.t('adminUi:aLotOfActionsInARow');
      default: return describeApiError(err, uiI18n.t('adminUi:unableToCompleteActionTryAgain'));
    }
  }
  return uiI18n.t('adminUi:unableToCompleteActionTryAgain');
}
