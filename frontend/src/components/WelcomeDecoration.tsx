export function WelcomeDecoration() {
  return (
    <div className="welcome-decoration" aria-hidden="true">
      <svg viewBox="80 230 860 570" fill="none" stroke="currentColor" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        {/* Simplified silhouette and controls from games-vault-logo.svg. */}
        <path className="welcome-decoration-body" d="M145 470 Q160 270 330 250 H694 Q864 270 879 470 L920 665 Q930 760 850 780 Q790 795 735 715 L665 620 Q640 590 605 590 H419 Q384 590 359 620 L289 715 Q234 795 174 780 Q94 760 104 665 Z" />
        <g opacity=".55" strokeWidth="16">
          <path d="M402 260 L386 398 M622 260 L610 398 M146 650 L267 710 M878 650 L757 710" />
          <path d="M394 596 Q416 566 455 566 H570 Q607 566 628 596 L653 633 Q666 653 645 670 L602 706 H420 L377 670 Q357 653 370 633 Z" />
        </g>
        <path d="M250 400 H287 V445 H332 V482 H287 V527 H250 V482 H205 V445 H250 Z" />
        <circle cx="430" cy="500" r="57" />
        <circle cx="655" cy="500" r="57" />
        <g strokeWidth="18">
          <circle cx="790" cy="360" r="20" />
          <circle cx="848" cy="415" r="20" />
          <circle cx="790" cy="470" r="20" />
          <circle cx="733" cy="415" r="20" />
        </g>
        <circle cx="505" cy="354" r="30" strokeWidth="16" opacity=".65" />
        <path d="M477 425 H495 M526 425 H544 M438 638 H468" strokeWidth="18" />
        <circle cx="557" cy="643" r="15" strokeWidth="16" />
      </svg>
    </div>
  )
}
