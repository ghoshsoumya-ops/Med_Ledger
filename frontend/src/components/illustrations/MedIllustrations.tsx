import React from 'react';

export const FragmentedToUnifiedIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 420 260" fill="none" className={className} role="img" aria-label="Connected hospitals uniting into one MedLedger patient memory">
    <rect x="8" y="8" width="404" height="244" rx="24" fill="#C9DAF0" stroke="#DBEAFE" strokeWidth="1.5"/>
    <path d="M40 70H380M40 130H380M40 190H380" stroke="#A8C5E8" strokeDasharray="4 6" strokeWidth="1"/>

    <g transform="rotate(-6 74 90)">
      <rect x="34" y="46" width="84" height="96" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5"/>
      <rect x="46" y="60" width="44" height="6" rx="3" fill="#167C78" fillOpacity="0.75"/>
      <rect x="46" y="74" width="60" height="4" rx="2" fill="#94A3B8"/>
      <rect x="46" y="84" width="52" height="4" rx="2" fill="#CBD5E1"/>
      <rect x="46" y="94" width="40" height="4" rx="2" fill="#CBD5E1"/>
    </g>
    <g transform="rotate(5 88 165)">
      <rect x="48" y="126" width="84" height="90" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5"/>
      <rect x="60" y="140" width="40" height="6" rx="3" fill="#167C78" fillOpacity="0.8"/>
      <rect x="60" y="154" width="58" height="4" rx="2" fill="#94A3B8"/>
      <rect x="60" y="164" width="48" height="4" rx="2" fill="#CBD5E1"/>
    </g>

    <path className="animate-ml-line" d="M138 96C165 96 168 130 194 130" stroke="#167C78" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="5 4"/>
    <path className="animate-ml-line" d="M138 168C165 168 168 130 194 130" stroke="#167C78" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="5 4"/>
    <circle cx="194" cy="130" r="6" fill="#167C78"/>

    <rect x="210" y="42" width="176" height="176" rx="18" fill="#344B3D"/>
    <rect x="224" y="56" width="148" height="28" rx="8" fill="#1E3A5F"/>
    <path d="M236 70H292" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round"/>
    <circle cx="352" cy="70" r="6" fill="#E7CF83"/>

    <rect x="224" y="96" width="148" height="30" rx="8" fill="#FFFFFF" fillOpacity="0.09"/>
    <circle cx="238" cy="111" r="5" fill="#F87171"/>
    <path d="M250 111H344" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round"/>

    <rect x="224" y="136" width="148" height="30" rx="8" fill="#FFFFFF" fillOpacity="0.09"/>
    <circle cx="238" cy="151" r="5" fill="#C9DAF0"/>
    <path d="M250 151H332" stroke="#DBEAFE" strokeWidth="2.4" strokeLinecap="round"/>

    <rect x="224" y="176" width="148" height="28" rx="8" fill="#167C78"/>
    <path d="M256 190H340" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round"/>
  </svg>
);

export const StepCaptureIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 180 120" fill="none" className={className} role="img" aria-label="Capture records via text, photo, and voice">
    <rect x="10" y="10" width="160" height="100" rx="16" fill="#C9DAF0"/>
    <rect x="26" y="24" width="54" height="72" rx="9" fill="#FFFFFF" stroke="#A8C5E8" strokeWidth="1.5"/>
    <path d="M36 40H68M36 52H62M36 64H56" stroke="#344B3D" strokeWidth="2.4" strokeLinecap="round"/>
    <circle cx="116" cy="44" r="18" fill="#167C78"/>
    <path d="M116 36V52M108 44H124" stroke="#E7CF83" strokeWidth="2.8" strokeLinecap="round"/>
    <rect x="92" y="72" width="60" height="22" rx="11" fill="#FFFFFF" stroke="#167C78" strokeWidth="1.5"/>
    <path d="M104 83V83M110 79V87M116 76V90M122 79V87M128 81V85M134 78V88M140 83V83" stroke="#167C78" strokeWidth="2.2" strokeLinecap="round"/>
  </svg>
);

export const StepMemoryIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 180 120" fill="none" className={className} role="img" aria-label="Patient-isolated persistent medical memory">
    <rect x="10" y="10" width="160" height="100" rx="16" fill="#BFDCD0"/>
    <circle cx="90" cy="60" r="22" fill="#344B3D"/>
    <path d="M90 50V70M80 60H100" stroke="#E7CF83" strokeWidth="3" strokeLinecap="round"/>
    <circle cx="42" cy="36" r="10" fill="#FFFFFF" stroke="#167C78" strokeWidth="2"/>
    <circle cx="138" cy="36" r="10" fill="#FFFFFF" stroke="#167C78" strokeWidth="2"/>
    <circle cx="42" cy="84" r="10" fill="#FFFFFF" stroke="#167C78" strokeWidth="2"/>
    <circle cx="138" cy="84" r="10" fill="#FFFFFF" stroke="#167C78" strokeWidth="2"/>
    <path className="animate-ml-line" d="M51 41L72 52M129 41L108 52M51 79L72 68M129 79L108 68" stroke="#167C78" strokeWidth="1.8" strokeDasharray="3 3"/>
  </svg>
);

export const StepContinueIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 180 120" fill="none" className={className} role="img" aria-label="Continue care across hospitals">
    <rect x="10" y="10" width="160" height="100" rx="16" fill="#C9DAF0"/>
    <rect x="24" y="34" width="44" height="54" rx="8" fill="#FFFFFF" stroke="#A8C5E8" strokeWidth="1.5"/>
    <path d="M46 46V60M39 53H53" stroke="#167C78" strokeWidth="2.5" strokeLinecap="round"/>
    <rect x="112" y="28" width="44" height="60" rx="8" fill="#344B3D"/>
    <path d="M124 44H144M124 54H140M124 64H136" stroke="#A8C5E8" strokeWidth="2.4" strokeLinecap="round"/>
    <path d="M74 60H104" stroke="#167C78" strokeWidth="2.8" strokeLinecap="round"/>
    <path d="M98 53L106 60L98 67" stroke="#167C78" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

export const SecurityShieldIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 280 220" fill="none" className={className} role="img" aria-label="Patient consent and access security shield">
    <circle cx="140" cy="110" r="96" fill="#C9DAF0"/>
    <circle cx="140" cy="110" r="74" stroke="#A8C5E8" strokeDasharray="6 6" strokeWidth="1.5"/>
    <path d="M140 34L202 58V108C202 149.4 175.6 184.2 140 196C104.4 184.2 78 149.4 78 108V58L140 34Z" fill="#344B3D"/>
    <path d="M140 50L188 68.5V107C188 140 167.5 168.5 140 178.5C112.5 168.5 92 140 92 107V68.5L140 50Z" stroke="#E7CF83" strokeOpacity="0.4" strokeWidth="1.5"/>
    <rect x="122" y="102" width="36" height="28" rx="6" fill="#FFFFFF"/>
    <path d="M129 102V94C129 87.9 133.9 83 140 83C146.1 83 151 87.9 151 94V102" stroke="#167C78" strokeWidth="4" strokeLinecap="round"/>
    <circle cx="140" cy="115" r="4" fill="#344B3D"/>
  </svg>
);

export const AuthHealthcareIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 360 280" fill="none" className={className} role="img" aria-label="Secure MedLedger access illustration">
    <rect x="16" y="16" width="328" height="248" rx="28" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5"/>
    <rect x="48" y="54" width="264" height="58" rx="14" fill="rgba(255,255,255,0.12)"/>
    <circle cx="76" cy="83" r="14" fill="#167C78"/>
    <path d="M76 76V90M69 83H83" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round"/>
    <rect x="104" y="72" width="120" height="8" rx="4" fill="#FFFFFF"/>
    <rect x="104" y="88" width="170" height="6" rx="3" fill="#A8C5E8" fillOpacity="0.7"/>
    <rect x="48" y="128" width="124" height="98" rx="14" fill="rgba(255,255,255,0.1)"/>
    <circle cx="76" cy="156" r="10" fill="#C9DAF0"/>
    <rect x="66" y="180" width="84" height="7" rx="3.5" fill="#E2E8F0"/>
    <rect x="66" y="196" width="60" height="6" rx="3" fill="#A8C5E8" fillOpacity="0.65"/>
    <rect x="188" y="128" width="124" height="98" rx="14" fill="rgba(13,148,136,0.28)"/>
    <circle cx="216" cy="156" r="10" fill="#E7CF83"/>
    <rect x="206" y="180" width="86" height="7" rx="3.5" fill="#FFFFFF"/>
    <rect x="206" y="196" width="68" height="6" rx="3" fill="#CCFBF1" fillOpacity="0.8"/>
  </svg>
);
