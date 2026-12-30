import { Icon, type IconName } from "./icon";

export function SwitchRow({ icon, tone, label, hint, checked, disabled, onToggle }: {
  icon: IconName; tone: string; label: string; hint: string; checked: boolean; disabled?: boolean; onToggle: () => void;
}) {
  return (
    <li>
      <button type="button" role="switch" className="link-row" aria-checked={checked} disabled={disabled} onClick={onToggle}>
        <span className="feature-icon" data-tone={tone}><Icon name={icon} /></span>
        <span className="row-text">{label}<small>{hint}</small></span>
        <span className="switch" aria-hidden="true" />
      </button>
    </li>
  );
}
