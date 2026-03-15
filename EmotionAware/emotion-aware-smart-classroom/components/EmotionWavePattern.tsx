'use client';

export function EmotionWaveVisualization() {
  return (
    <svg
      className="emotion-wave w-full h-full"
      viewBox="0 0 400 400"
      preserveAspectRatio="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Animated gradient definitions */}
      <defs>
        <linearGradient
          id="emotionGradient1"
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.6" />
          <stop offset="50%" stopColor="#60a5fa" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.2" />
        </linearGradient>

        <linearGradient
          id="emotionGradient2"
          x1="100%"
          y1="0%"
          x2="0%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.1" />
        </linearGradient>

        <filter id="emotionGlow">
          <feGaussianBlur stdDeviation="3" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Wave 1 - Primary */}
      <path
        d="M0,200 Q100,150 200,200 T400,200 L400,400 L0,400 Z"
        fill="url(#emotionGradient1)"
        filter="url(#emotionGlow)"
        opacity="0.7"
      >
        <animate
          attributeName="d"
          values="
            M0,200 Q100,150 200,200 T400,200 L400,400 L0,400 Z;
            M0,200 Q100,180 200,170 T400,200 L400,400 L0,400 Z;
            M0,200 Q100,150 200,200 T400,200 L400,400 L0,400 Z
          "
          dur="6s"
          repeatCount="indefinite"
        />
      </path>

      {/* Wave 2 - Secondary */}
      <path
        d="M0,250 Q100,200 200,250 T400,250 L400,400 L0,400 Z"
        fill="url(#emotionGradient2)"
        opacity="0.5"
      >
        <animate
          attributeName="d"
          values="
            M0,250 Q100,200 200,250 T400,250 L400,400 L0,400 Z;
            M0,250 Q100,230 200,220 T400,250 L400,400 L0,400 Z;
            M0,250 Q100,200 200,250 T400,250 L400,400 L0,400 Z
          "
          dur="7s"
          repeatCount="indefinite"
        />
      </path>

      {/* Wave 3 - Tertiary */}
      <path
        d="M0,300 Q100,260 200,280 T400,300 L400,400 L0,400 Z"
        fill="url(#emotionGradient1)"
        opacity="0.3"
      >
        <animate
          attributeName="d"
          values="
            M0,300 Q100,260 200,280 T400,300 L400,400 L0,400 Z;
            M0,300 Q100,270 200,280 T400,300 L400,400 L0,400 Z;
            M0,300 Q100,260 200,280 T400,300 L400,400 L0,400 Z
          "
          dur="8s"
          repeatCount="indefinite"
        />
      </path>

      {/* Floating dots representing data points */}
      <circle cx="80" cy="200" r="4" fill="#3b82f6" opacity="0.4">
        <animate
          attributeName="cy"
          values="200;180;200"
          dur="4s"
          repeatCount="indefinite"
        />
      </circle>
      <circle cx="160" cy="220" r="3" fill="#60a5fa" opacity="0.3">
        <animate
          attributeName="cy"
          values="220;190;220"
          dur="5s"
          repeatCount="indefinite"
        />
      </circle>
      <circle cx="280" cy="210" r="3.5" fill="#06b6d4" opacity="0.35">
        <animate
          attributeName="cy"
          values="210;230;210"
          dur="4.5s"
          repeatCount="indefinite"
        />
      </circle>
      <circle cx="340" cy="240" r="3" fill="#3b82f6" opacity="0.4">
        <animate
          attributeName="cy"
          values="240;200;240"
          dur="5.5s"
          repeatCount="indefinite"
        />
      </circle>
    </svg>
  );
}
