import React from 'react';

interface IllustrationProps {
  className?: string;
}

/**
 * Fragmented paper visits -> unified structured medical ledger (Landing sage/moss/ivory palette)
 */
export const LandingFragmentedToUnifiedSvg: React.FC<IllustrationProps> = ({ className = '' }) => (
  <svg
    viewBox="0 0 420 220"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Fragmented paper prescriptions converging into one patient-controlled medical memory"
  >
    {/* Left fragmented paper documents */}
    <g>
      <rect x="16" y="28" width="96" height="58" rx="10" fill="#FAF8F3" stroke="#C6D8C5" strokeWidth="1.4" />
      <rect x="28" y="42" width="44" height="5.5" rx="2.75" fill="#3B624D" fillOpacity="0.45" />
      <rect x="28" y="54" width="66" height="4.5" rx="2.25" fill="#DCE7DB" />
      <rect x="28" y="65" width="52" height="4.5" rx="2.25" fill="#DCE7DB" />

      <rect x="26" y="96" width="96" height="54" rx="10" fill="#FDF5EE" stroke="#E5A97C" strokeWidth="1.4" />
      <rect x="38" y="110" width="52" height="5.5" rx="2.75" fill="#C2753D" fillOpacity="0.55" />
      <rect x="38" y="122" width="64" height="4.5" rx="2.25" fill="#F5CCA8" fillOpacity="0.65" />
      <rect x="38" y="133" width="42" height="4.5" rx="2.25" fill="#F5CCA8" fillOpacity="0.65" />

      <rect x="18" y="160" width="96" height="44" rx="10" fill="#FAF8F3" stroke="#C6D8C5" strokeWidth="1.4" />
      <rect x="30" y="173" width="48" height="5.5" rx="2.75" fill="#5A7D68" fillOpacity="0.55" />
      <rect x="30" y="185" width="60" height="4.5" rx="2.25" fill="#DCE7DB" />
    </g>

    {/* Converging flow lines */}
    <path d="M116 57 C168 57, 178 110, 224 110" stroke="#3B624D" strokeOpacity="0.5" strokeWidth="2" className="ml-svg-dash-flow" />
    <path d="M126 123 C172 123, 182 110, 224 110" stroke="#C2753D" strokeOpacity="0.55" strokeWidth="2" className="ml-svg-dash-flow" />
    <path d="M118 182 C170 182, 180 110, 224 110" stroke="#5A7D68" strokeOpacity="0.5" strokeWidth="2" className="ml-svg-dash-flow" />

    {/* Center MedLedger Moss Node */}
    <g>
      <circle cx="242" cy="110" r="24" fill="#2F4F3E" />
      <circle cx="242" cy="110" r="30" stroke="#C6D8C5" strokeOpacity="0.65" strokeDasharray="3 4" />
      <rect x="239.5" y="99" width="5" height="22" rx="2.5" fill="#FAF8F3" />
      <rect x="231" y="107.5" width="22" height="5" rx="2.5" fill="#FAF8F3" />
    </g>

    {/* Right unified structured medical card */}
    <g>
      <rect x="284" y="34" width="120" height="152" rx="16" fill="#FFFFFF" stroke="#C6D8C5" strokeWidth="1.5" />
      <rect x="284" y="34" width="120" height="32" rx="16" fill="#2F4F3E" />
      <rect x="284" y="54" width="120" height="12" fill="#2F4F3E" />
      <text x="300" y="54" fill="#FAF8F3" fontSize="10.5" fontWeight="700" fontFamily="Inter, sans-serif">Unified Record</text>
      <rect x="298" y="80" width="92" height="20" rx="6" fill="#FDF5EE" stroke="#F5CCA8" />
      <rect x="306" y="88" width="48" height="4" rx="2" fill="#B45324" fillOpacity="0.65" />
      <rect x="298" y="110" width="92" height="20" rx="6" fill="#EBF1EA" stroke="#C6D8C5" />
      <rect x="306" y="118" width="58" height="4" rx="2" fill="#2F4F3E" fillOpacity="0.65" />
      <rect x="298" y="140" width="92" height="30" rx="6" fill="#FAF8F3" stroke="#DCE7DB" />
      <circle cx="312" cy="155" r="3" fill="#3B624D" />
      <circle cx="336" cy="155" r="3" fill="#3B624D" />
      <circle cx="360" cy="155" r="3" fill="#D98A4E" />
    </g>
  </svg>
);

export const LandingStepCaptureSvg: React.FC<IllustrationProps> = ({ className = '' }) => (
  <svg viewBox="0 0 180 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <rect x="14" y="16" width="152" height="88" rx="16" fill="#EBF1EA" fillOpacity="0.7" />
    <rect x="28" y="28" width="44" height="60" rx="9" fill="#FFFFFF" stroke="#C6D8C5" />
    <rect x="36" y="40" width="28" height="4" rx="2" fill="#3B624D" />
    <rect x="36" y="50" width="22" height="4" rx="2" fill="#DCE7DB" />
    <rect x="36" y="60" width="26" height="4" rx="2" fill="#DCE7DB" />
    <rect x="82" y="28" width="70" height="26" rx="8" fill="#FDF5EE" stroke="#F5CCA8" />
    <circle cx="96" cy="41" r="6" fill="#D98A4E" fillOpacity="0.24" />
    <rect x="108" y="39" width="34" height="4" rx="2" fill="#9A5B3A" />
    <rect x="82" y="62" width="70" height="26" rx="8" fill="#FFFFFF" stroke="#C6D8C5" />
    <path d="M92 75H98L102 68L107 82L112 72L115 75H122" stroke="#2F4F3E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="128" y="73" width="16" height="4" rx="2" fill="#5A7D68" />
  </svg>
);

export const LandingStepMemorySvg: React.FC<IllustrationProps> = ({ className = '' }) => (
  <svg viewBox="0 0 180 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <rect x="14" y="16" width="152" height="88" rx="16" fill="#F4EDE2" fillOpacity="0.72" />
    <circle cx="90" cy="60" r="26" fill="#2F4F3E" />
    <circle cx="90" cy="60" r="34" stroke="#5A7D68" strokeOpacity="0.4" strokeDasharray="3 4" />
    <circle cx="42" cy="40" r="9" fill="#FFFFFF" stroke="#C6D8C5" />
    <circle cx="138" cy="42" r="9" fill="#FDF5EE" stroke="#E5A97C" />
    <circle cx="44" cy="82" r="9" fill="#FFFFFF" stroke="#C6D8C5" />
    <circle cx="136" cy="82" r="9" fill="#FFFFFF" stroke="#C6D8C5" />
    <path d="M51 44L68 53M129 46L113 53M53 78L68 68M127 78L113 68" stroke="#3B624D" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="88" y="49" width="4" height="22" rx="2" fill="#FAF8F3" />
    <rect x="79" y="58" width="22" height="4" rx="2" fill="#FAF8F3" />
  </svg>
);

export const LandingStepContinueSvg: React.FC<IllustrationProps> = ({ className = '' }) => (
  <svg viewBox="0 0 180 120" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <rect x="14" y="16" width="152" height="88" rx="16" fill="#EBF1EA" fillOpacity="0.72" />
    <rect x="26" y="28" width="128" height="64" rx="11" fill="#FFFFFF" stroke="#C6D8C5" />
    <rect x="38" y="40" width="54" height="10" rx="5" fill="#FDF5EE" stroke="#F5CCA8" />
    <rect x="44" y="43.5" width="38" height="3" rx="1.5" fill="#B45324" />
    <rect x="100" y="40" width="42" height="10" rx="5" fill="#EBF1EA" />
    <rect x="106" y="43.5" width="30" height="3" rx="1.5" fill="#2F4F3E" />
    <rect x="38" y="58" width="104" height="7" rx="3.5" fill="#DCE7DB" />
    <rect x="38" y="71" width="76" height="7" rx="3.5" fill="#2F4F3E" fillOpacity="0.72" />
  </svg>
);

export const LandingSecurityShieldSvg: React.FC<IllustrationProps> = ({ className = '' }) => (
  <svg viewBox="0 0 360 220" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} role="img" aria-label="Patient consent shield protecting isolated memory spaces">
    <rect x="16" y="16" width="328" height="188" rx="22" fill="#EBF1EA" fillOpacity="0.6" stroke="#C6D8C5" strokeWidth="1.2" />
    {/* Consent Shield Centerpiece */}
    <path
      d="M114 48L166 68V114C166 149 144 176 114 186C84 176 62 149 62 114V68L114 48Z"
      fill="#2F4F3E"
    />
    <path
      d="M114 58L156 74V113C156 142 138 164 114 173C90 164 72 142 72 113V74L114 58Z"
      fill="#3B624D"
      stroke="#DCE7DB"
      strokeOpacity="0.35"
    />
    <circle cx="114" cy="112" r="20" fill="#FAF8F3" />
    <path d="M105 112L111 118L124 105" stroke="#2F4F3E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

    {/* Right-side security cards */}
    <rect x="188" y="44" width="136" height="40" rx="11" fill="#FFFFFF" stroke="#C6D8C5" />
    <circle cx="206" cy="64" r="6" fill="#2F4F3E" />
    <text x="220" y="61" fill="#2F4F3E" fontSize="9.5" fontWeight="700" fontFamily="Inter, sans-serif">Explicit Consent</text>
    <text x="220" y="74" fill="#5A7D68" fontSize="8.2" fontWeight="500" fontFamily="Inter, sans-serif">Per-consultation scope</text>

    <rect x="188" y="92" width="136" height="40" rx="11" fill="#FDF5EE" stroke="#F5CCA8" />
    <circle cx="206" cy="112" r="6" fill="#D98A4E" />
    <text x="220" y="109" fill="#8C401B" fontSize="9.5" fontWeight="700" fontFamily="Inter, sans-serif">Isolated Memory</text>
    <text x="220" y="122" fill="#9A5B3A" fontSize="8.2" fontWeight="500" fontFamily="Inter, sans-serif">Path 1 patient keyspace</text>

    <rect x="188" y="140" width="136" height="40" rx="11" fill="#FFFFFF" stroke="#C6D8C5" />
    <circle cx="206" cy="160" r="6" fill="#5A7D68" />
    <text x="220" y="157" fill="#2F4F3E" fontSize="9.5" fontWeight="700" fontFamily="Inter, sans-serif">Access Audit Trail</text>
    <text x="220" y="170" fill="#5A7D68" fontSize="8.2" fontWeight="500" fontFamily="Inter, sans-serif">Revoke or delete anytime</text>
  </svg>
);
