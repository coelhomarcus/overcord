import { useTranslation } from 'react-i18next';
import { HelpIcon } from '@/shared/ui/icons';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/primitives/tooltip';
import { useNavigate } from 'react-router';
import { ROUTES } from '@/shared/lib/routes';
import { useSupportNews } from './mySupport';

/** The top bar's way into Support (the last settings category), beside the inbox. A dot says the team
 * answered or moved a ticket its author has not read yet. */
export function SupportButton() {
  const { t } = useTranslation('shell');
  const navigate = useNavigate();
  const news = useSupportNews();
  const label = news > 0 ? t('supportNews', { count: news }) : t('support');
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={label}
        onClick={() => navigate(ROUTES.settingsTab('support'))}
        className="relative grid size-7 place-items-center rounded-md text-text-secondary transition-colors hover:text-text-primary focus-ring"
      >
        <HelpIcon size={20} aria-hidden />
        {news > 0 && <span aria-hidden data-testid="support-dot" className="absolute right-1 top-1 size-2 rounded-full bg-primary" />}
      </TooltipTrigger>
      <TooltipContent side="bottom">{t('support')}</TooltipContent>
    </Tooltip>
  );
}
