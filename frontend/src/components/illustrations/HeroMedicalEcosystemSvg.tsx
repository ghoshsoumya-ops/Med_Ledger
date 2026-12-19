import React, { useEffect, useState } from 'react';

interface HeroMedicalEcosystemSvgProps {
  className?: string;
}

/**
 * Cohesive medtech ecosystem vector illustration showing a central persistent
 * patient medical record connected across hospitals, prescriptions, timeline,
 * and safety shield indicators in moss green, soft sage, warm ivory, and peach.
 */
export const HeroMedicalEcosystemSvg: React.FC<HeroMedicalEcosystemSvgProps> = ({ className = '' }) => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(media.matches);
    const onChange = () => setPrefersReducedMotion(media.matches);
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);

  return (
    <svg
      viewBox="0 0 620 500"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-full h-auto select-none ${className}`}
      role="img"
      aria-label="MedLedger connected medical memory ecosystem linking hospitals, prescriptions, and timeline to one central patient record"
    >
      <defs>
        <radialGradient id="ecoHaloOrange" cx="55%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FBE6D4" stopOpacity="0.65" />
          <stop offset="60%" stopColor="#EBF1EA" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#FAF8F3" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="ecoHubCard" x1="185" y1="90" x2="435" y2="395" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="65%" stopColor="#FAF8F3" stopOpacity="0.94" />
          <stop offset="100%" stopColor="#F4EDE2" stopOpacity="0.92" />
        </linearGradient>

        <linearGradient id="ecoMossHeader" x1="190" y1="95" x2="430" y2="155" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#233C2F" />
          <stop offset="60%" stopColor="#2F4F3E" />
          <stop offset="100%" stopColor="#49745C" />
        </linearGradient>

        <linearGradient id="ecoSheenGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <linearGradient id="ecoNodeGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.94" />
          <stop offset="100%" stopColor="#EBF1EA" stopOpacity="0.88" />
        </linearGradient>

        <filter id="ecoCardShadow" x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="18" stdDeviation="16" floodColor="#2F4F3E" floodOpacity="0.14" />
        </filter>

        <filter id="ecoNodeShadow" x="-20%" y="-20%" width="140%" height="145%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#2F4F3E" floodOpacity="0.11" />
        </filter>

        <clipPath id="ecoHubClip">
          <rect x="190" y="96" width="240" height="292" rx="24" />
        </clipPath>

        {/* Connection paths referenced both by stroked lines and animateMotion */}
        <path id="ecoPathTopLeft" d="M 134 128 C 170 128, 174 176, 194 188" />
        <path id="ecoPathTopRight" d="M 486 132 C 450 132, 446 184, 426 196" />
        <path id="ecoPathBottomLeft" d="M 140 344 C 174 344, 176 296, 194 282" />
        <path id="ecoPathBottomRight" d="M 484 352 C 450 352, 446 300, 426 286" />
      </defs>

      {/* Soft Ambient Aura behind ecosystem */}
      <circle cx="315" cy="245" r="220" fill="url(#ecoHaloOrange)" />

      {/* Subtle Orbital Connection Rings */}
      <ellipse
        cx="310"
        cy="244"
        rx="214"
        ry="162"
        stroke="#5A7D68"
        strokeOpacity="0.16"
        strokeWidth="1.2"
        strokeDasharray="4 6"
      />
      <ellipse
        cx="310"
        cy="244"
        rx="168"
        ry="128"
        stroke="#E5A97C"
        strokeOpacity="0.22"
        strokeWidth="1.1"
      />

      {/* Base Connection Paths */}
      <g fill="none" strokeLinecap="round">
        <use href="#ecoPathTopLeft" stroke="#C6D8C5" strokeWidth="2.4" />
        <use href="#ecoPathTopLeft" stroke="#3B624D" strokeOpacity="0.65" strokeWidth="2" className="ml-svg-dash-flow" />

        <use href="#ecoPathTopRight" stroke="#C6D8C5" strokeWidth="2.4" />
        <use href="#ecoPathTopRight" stroke="#3B624D" strokeOpacity="0.65" strokeWidth="2" className="ml-svg-dash-flow" />

        <use href="#ecoPathBottomLeft" stroke="#E8D7C5" strokeWidth="2.4" />
        <use href="#ecoPathBottomLeft" stroke="#D18852" strokeOpacity="0.6" strokeWidth="2" className="ml-svg-dash-flow" />

        <use href="#ecoPathBottomRight" stroke="#C6D8C5" strokeWidth="2.4" />
        <use href="#ecoPathBottomRight" stroke="#3B624D" strokeOpacity="0.65" strokeWidth="2" className="ml-svg-dash-flow" />
      </g>

      {/* Animated Traveling Connection Dots */}
      {!prefersReducedMotion && (
        <g>
          <circle r="4.5" fill="#2F4F3E" stroke="#FAF8F3" strokeWidth="1.5">
            <animateMotion dur="4.2s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
              <mpath href="#ecoPathTopLeft" />
            </animateMotion>
          </circle>
          <circle r="4.5" fill="#3B624D" stroke="#FAF8F3" strokeWidth="1.5">
            <animateMotion dur="4.8s" begin="1.1s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
              <mpath href="#ecoPathTopRight" />
            </animateMotion>
          </circle>
          <circle r="4.5" fill="#D98A4E" stroke="#FAF8F3" strokeWidth="1.5">
            <animateMotion dur="4.5s" begin="0.5s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
              <mpath href="#ecoPathBottomLeft" />
            </animateMotion>
          </circle>
          <circle r="4.5" fill="#2F4F3E" stroke="#FAF8F3" strokeWidth="1.5">
            <animateMotion dur="5s" begin="1.8s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
              <mpath href="#ecoPathBottomRight" />
            </animateMotion>
          </circle>
        </g>
      )}

      {/* ================================================================
          SATELLITE NODE 1: District Hospital (Top-Left)
          ================================================================ */}
      <g className="ml-svg-float-a" filter="url(#ecoNodeShadow)">
        <rect x="28" y="66" width="126" height="92" rx="18" fill="url(#ecoNodeGlass)" stroke="#FFFFFF" strokeWidth="1.5" />
        <rect x="28.75" y="66.75" width="124.5" height="90.5" rx="17.25" stroke="#2F4F3E" strokeOpacity="0.14" strokeWidth="1" />
        {/* Hospital building icon */}
        <rect x="44" y="84" width="32" height="30" rx="6" fill="#EBF1EA" stroke="#3B624D" strokeWidth="1.5" />
        <rect x="58.5" y="89.5" width="3" height="10" rx="1.5" fill="#2F4F3E" />
        <rect x="55" y="93" width="10" height="3" rx="1.5" fill="#2F4F3E" />
        <rect x="56" y="104" width="8" height="10" rx="2" fill="#5A7D68" fillOpacity="0.5" />
        {/* Text / status bars */}
        <text x="86" y="95" fill="#2F4F3E" fontSize="10.5" fontWeight="700" fontFamily="Inter, sans-serif">Hospital A</text>
        <text x="86" y="109" fill="#5A7D68" fontSize="9" fontWeight="500" fontFamily="Inter, sans-serif">District Care</text>
        <rect x="44" y="126" width="94" height="16" rx="8" fill="#FAF8F3" stroke="#DCE7DB" />
        <circle cx="54" cy="134" r="3" fill="#3B624D" />
        <rect x="63" y="132" width="60" height="4" rx="2" fill="#5A7D68" fillOpacity="0.45" />
      </g>

      {/* ================================================================
          SATELLITE NODE 2: Specialist Care / Referral (Top-Right)
          ================================================================ */}
      <g className="ml-svg-float-b" filter="url(#ecoNodeShadow)">
        <rect x="466" y="72" width="128" height="92" rx="18" fill="url(#ecoNodeGlass)" stroke="#FFFFFF" strokeWidth="1.5" />
        <rect x="466.75" y="72.75" width="126.5" height="90.5" rx="17.25" stroke="#2F4F3E" strokeOpacity="0.14" strokeWidth="1" />
        {/* Shield & stethoscope emblem */}
        <rect x="482" y="88" width="32" height="32" rx="9" fill="#FDF5EE" stroke="#E5A97C" strokeWidth="1.4" />
        <path d="M498 95L506 98.5V104C506 108.6 502.5 112.4 498 113.8C493.5 112.4 490 108.6 490 104V98.5L498 95Z" fill="#2F4F3E" fillOpacity="0.15" stroke="#2F4F3E" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M495 104.2L497.2 106.4L501.4 101.8" stroke="#2F4F3E" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <text x="522" y="100" fill="#2F4F3E" fontSize="10.5" fontWeight="700" fontFamily="Inter, sans-serif">Hospital B</text>
        <text x="522" y="114" fill="#5A7D68" fontSize="9" fontWeight="500" fontFamily="Inter, sans-serif">Specialist Brief</text>
        <rect x="482" y="132" width="96" height="16" rx="8" fill="#EBF1EA" />
        <circle cx="493" cy="140" r="3" fill="#2F4F3E" />
        <rect x="502" y="138" width="62" height="4" rx="2" fill="#2F4F3E" fillOpacity="0.45" />
      </g>

      {/* ================================================================
          SATELLITE NODE 3: Prescription & Lab Sheet (Bottom-Left)
          ================================================================ */}
      <g className="ml-svg-float-b" filter="url(#ecoNodeShadow)">
        <rect x="30" y="294" width="132" height="106" rx="18" fill="#FFFFFF" fillOpacity="0.95" stroke="#E8D7C5" strokeWidth="1.4" />
        {/* Warm folded paper corner */}
        <path d="M138 294H144C153.941 294 162 302.059 162 312V318L138 294Z" fill="#FBE6D4" />
        <rect x="46" y="310" width="24" height="24" rx="7" fill="#FDF5EE" stroke="#E5A97C" />
        <text x="51.5" y="326" fill="#B86B35" fontSize="11" fontWeight="800" fontFamily="Inter, sans-serif">Rx</text>
        <text x="78" y="320" fill="#2F4F3E" fontSize="10.5" fontWeight="700" fontFamily="Inter, sans-serif">Prescriptions</text>
        <text x="78" y="333" fill="#5A7D68" fontSize="8.8" fontWeight="500" fontFamily="Inter, sans-serif">Photo • Voice • Text</text>
        {/* Prescription lines */}
        <rect x="46" y="348" width="98" height="6" rx="3" fill="#EBF1EA" />
        <rect x="46" y="348" width="62" height="6" rx="3" fill="#5A7D68" fillOpacity="0.55" />
        <rect x="46" y="362" width="98" height="6" rx="3" fill="#F4EDE2" />
        <rect x="46" y="362" width="46" height="6" rx="3" fill="#D98A4E" fillOpacity="0.65" />
        <rect x="46" y="376" width="76" height="6" rx="3" fill="#EBF1EA" />
      </g>

      {/* ================================================================
          SATELLITE NODE 4: Patient Timeline Preview (Bottom-Right)
          ================================================================ */}
      <g className="ml-svg-float-a" filter="url(#ecoNodeShadow)">
        <rect x="462" y="302" width="134" height="102" rx="18" fill="url(#ecoNodeGlass)" stroke="#FFFFFF" strokeWidth="1.5" />
        <rect x="462.75" y="302.75" width="132.5" height="100.5" rx="17.25" stroke="#2F4F3E" strokeOpacity="0.14" strokeWidth="1" />
        <text x="478" y="324" fill="#2F4F3E" fontSize="10.5" fontWeight="700" fontFamily="Inter, sans-serif">Care Timeline</text>
        <text x="478" y="337" fill="#5A7D68" fontSize="8.8" fontWeight="500" fontFamily="Inter, sans-serif">Chronological Journey</text>
        {/* Horizontal Timeline Track */}
        <line x1="482" y1="360" x2="574" y2="360" stroke="#C6D8C5" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="486" cy="360" r="4.5" fill="#5A7D68" />
        <circle cx="528" cy="360" r="4.5" fill="#3B624D" />
        <circle cx="570" cy="360" r="5" fill="#D98A4E" stroke="#FAF8F3" strokeWidth="1.5" />
        {/* Animated sliding progress indicator dot */}
        <circle cx="496" cy="360" r="3" fill="#FAF8F3" className="ml-svg-timeline-pulse" />
        <rect x="478" y="376" width="44" height="14" rx="7" fill="#FAF8F3" stroke="#DCE7DB" />
        <rect x="486" y="381.5" width="28" height="3" rx="1.5" fill="#5A7D68" />
        <rect x="528" y="376" width="52" height="14" rx="7" fill="#FDF5EE" stroke="#F5CCA8" />
        <rect x="536" y="381.5" width="36" height="3" rx="1.5" fill="#C2753D" />
      </g>

      {/* ================================================================
          CENTRAL VISUAL FOCUS: Persistent Medical Record Hub
          ================================================================ */}
      <g filter="url(#ecoCardShadow)">
        <g clipPath="url(#ecoHubClip)">
          {/* Frosted warm ivory card surface */}
          <rect x="190" y="96" width="240" height="292" rx="24" fill="url(#ecoHubCard)" />

          {/* Header Band */}
          <rect x="190" y="96" width="240" height="68" fill="url(#ecoMossHeader)" />
          {/* Header Content */}
          <rect x="208" y="112" width="30" height="30" rx="9" fill="#FAF8F3" fillOpacity="0.16" stroke="#FAF8F3" strokeOpacity="0.28" />
          <path d="M216 134V121L223 128L230 121V134" stroke="#FAF8F3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <text x="247" y="124" fill="#FAF8F3" fontSize="11.5" fontWeight="700" fontFamily="Inter, sans-serif">Medical Memory</text>
          <text x="247" y="139" fill="#DCE7DB" fontSize="9.2" fontWeight="500" fontFamily="Inter, sans-serif">Patient-Controlled Ledger</text>

          {/* Verified Shield Pill */}
          <rect x="352" y="115" width="62" height="22" rx="11" fill="#FBE6D4" fillOpacity="0.22" stroke="#F5CCA8" strokeOpacity="0.55" />
          <circle cx="363" cy="126" r="3" fill="#FBE6D4" />
          <text x="371" y="129.5" fill="#FAF8F3" fontSize="8.8" fontWeight="600" fontFamily="Inter, sans-serif">Consent</text>

          {/* Row 1: Critical Allergy Guard */}
          <rect x="208" y="180" width="204" height="50" rx="14" fill="#FDF5EE" stroke="#F5CCA8" strokeWidth="1.2" />
          <circle cx="228" cy="205" r="10" fill="#FBE6D4" />
          <path d="M228 199V206" stroke="#B45324" strokeWidth="2" strokeLinecap="round" />
          <circle cx="228" cy="210" r="1.3" fill="#B45324" />
          <text x="246" y="201" fill="#8C401B" fontSize="10" fontWeight="700" fontFamily="Inter, sans-serif">Allergy Alert Surfaced</text>
          <text x="246" y="216" fill="#9A5B3A" fontSize="8.8" fontWeight="500" fontFamily="Inter, sans-serif">Flagged prior to prescribing</text>

          {/* Row 2: Active & Past Medicines */}
          <rect x="208" y="242" width="204" height="50" rx="14" fill="#EBF1EA" stroke="#C6D8C5" strokeWidth="1.2" />
          <rect x="218" y="255" width="22" height="22" rx="7" fill="#2F4F3E" />
          <rect x="224" y="264.2" width="10" height="3.6" rx="1.8" fill="#FAF8F3" />
          <rect x="227.2" y="261" width="3.6" height="10" rx="1.8" fill="#FAF8F3" />
          <text x="248" y="263" fill="#233C2F" fontSize="10" fontWeight="700" fontFamily="Inter, sans-serif">Treatment Continuity</text>
          <text x="248" y="278" fill="#49745C" fontSize="8.8" fontWeight="500" fontFamily="Inter, sans-serif">Dosage, outcomes &amp; lab trends</text>

          {/* Row 3: Multi-Hospital Memory Strip */}
          <rect x="208" y="304" width="204" height="66" rx="14" fill="#FFFFFF" stroke="#DCE7DB" strokeWidth="1.2" />
          <text x="222" y="324" fill="#2F4F3E" fontSize="9.8" fontWeight="700" fontFamily="Inter, sans-serif">Across Hospitals Snapshot</text>
          <rect x="222" y="335" width="54" height="22" rx="7" fill="#F4EDE2" />
          <text x="231" y="349.5" fill="#4A3E33" fontSize="8.5" fontWeight="600" fontFamily="Inter, sans-serif">Visit 01</text>
          <rect x="283" y="335" width="54" height="22" rx="7" fill="#EBF1EA" />
          <text x="292" y="349.5" fill="#2F4F3E" fontSize="8.5" fontWeight="600" fontFamily="Inter, sans-serif">Lab Sync</text>
          <rect x="344" y="335" width="54" height="22" rx="7" fill="#2F4F3E" />
          <text x="353" y="349.5" fill="#FAF8F3" fontSize="8.5" fontWeight="600" fontFamily="Inter, sans-serif">Briefing</text>

          {/* Animated gentle sheen sweeping diagonally across central record card */}
          <rect x="190" y="96" width="84" height="310" fill="url(#ecoSheenGrad)" className="ml-svg-sheen" />
        </g>
        {/* Crisp outer frame stroke */}
        <rect x="190.75" y="96.75" width="238.5" height="290.5" rx="23.25" stroke="#2F4F3E" strokeOpacity="0.18" strokeWidth="1.5" />
      </g>

      {/* ================================================================
          FLOATING ACCENT: Pulsing Medical Cross & Privacy Shield
          ================================================================ */}
      <g className="ml-svg-cross-pulse" filter="url(#ecoNodeShadow)">
        <circle cx="310" cy="64" r="24" fill="#FAF8F3" stroke="#C6D8C5" strokeWidth="1.5" />
        <circle cx="310" cy="64" r="18" fill="#EBF1EA" />
        <rect x="307.5" y="54.5" width="5" height="19" rx="2.5" fill="#2F4F3E" />
        <rect x="300.5" y="61.5" width="19" height="5" rx="2.5" fill="#2F4F3E" />
      </g>

      {/* Bottom subtle legend bar */}
      <g>
        <rect x="206" y="418" width="208" height="30" rx="15" fill="#FFFFFF" fillOpacity="0.82" stroke="#C6D8C5" />
        <circle cx="224" cy="433" r="4" fill="#3B624D" />
        <text x="234" y="436.5" fill="#2F4F3E" fontSize="9.5" fontWeight="600" fontFamily="Inter, sans-serif">
          Synthesized Patient Continuity Model
        </text>
      </g>
    </svg>
  );
};
