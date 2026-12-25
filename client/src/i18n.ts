import type { ErrorType } from "@bb/shared";

const VI_HINTS_STORAGE_KEY = "bb:viHints";

export function loadViHintsPref(): boolean {
  try {
    return window.localStorage.getItem(VI_HINTS_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveViHintsPref(enabled: boolean): void {
  try {
    window.localStorage.setItem(VI_HINTS_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // ignore storage errors (private mode / quota)
  }
}

/**
 * Fallback Vietnamese glosses for spatial vocabulary and colors.
 * Scene-level `hintsVi` always takes precedence when provided.
 */
export const VOCAB_VI_FALLBACK: Record<string, string> = {
  "to the left of": "bên trái của",
  "to the right of": "bên phải của",
  "on the left": "ở bên trái",
  "on the right": "ở bên phải",
  "next to": "cạnh / kế bên",
  beside: "bên cạnh",
  near: "gần",
  "on top of": "ở trên",
  on: "ở trên",
  under: "ở dưới",
  "in front of": "ở phía trước",
  behind: "ở phía sau",
  between: "ở giữa",
  opposite: "đối diện",
  across: "bên kia / đối diện",
  "in the corner": "ở trong góc",
  "back wall": "tường phía sau",
  "front wall": "tường phía trước",
  facing: "hướng về phía",
  diagonal: "chéo nhau",
  row: "hàng",
  rows: "các hàng",
  "near the door": "gần cửa",
  "under the window": "dưới cửa sổ",
  red: "màu đỏ",
  blue: "màu xanh dương",
  green: "màu xanh lá",
  yellow: "màu vàng",
  white: "màu trắng",
  black: "màu đen",
  brown: "màu nâu",
};

export function getViHint(phrase: string, sceneHintsVi?: Record<string, string>): string | null {
  if (sceneHintsVi) {
    const exact = sceneHintsVi[phrase];
    if (exact) return exact;
    const lowerKey = Object.keys(sceneHintsVi).find(
      (key) => key.toLowerCase() === phrase.toLowerCase(),
    );
    if (lowerKey) return sceneHintsVi[lowerKey] ?? null;
  }
  return VOCAB_VI_FALLBACK[phrase.toLowerCase()] ?? null;
}

export const ERROR_LABELS: Record<ErrorType, string> = {
  missing: "Missing object",
  extra: "Extra distractor",
  wrong_color: "Wrong color",
  wrong_position: "Wrong spot",
  wrong_side: "Left / right flipped",
  wrong_depth: "Front / back flipped",
  wrong_support: "On vs next to",
  wrong_rotation: "Facing wrong way",
};

export const UI_STRINGS = {
  appName: "Blind Build",
  tagline: "Say it so they can build it.",
  viToggleLabel: "VI hints",
  viToggleTitle: "Show Vietnamese vocabulary hints",
  demoBadge: "Demo",
  mockBadge: "Mock",

  home: {
    nameLabel: "Your display name",
    namePlaceholder: "e.g. An, Minh, Linh...",
    classCodeLabel: "Class code",
    classCodeOptional: "Optional",
    classCodePlaceholder: "e.g. ENG201",
    createGame: "Create game",
    joinTitle: "Join with code",
    roomCodePlaceholder: "ABCD",
    joinGame: "Join",
    forTeachers: "For teachers",
    artGallery: "Art gallery",
    nameRequired: "Please enter your display name first.",
    codeRequired: "Enter a 4-letter room code.",
    howToTitle: "How to play",
    steps: [
      {
        title: "1. See it",
        body: "The Describer gets a finished room. The Builder only sees the empty floor.",
      },
      {
        title: "2. Say it",
        body: "Describe every item out loud in English. Left and right mean left and right on screen.",
      },
      {
        title: "3. Reveal & learn",
        body: "Compare both rooms side by side, get your score, and swap roles!",
      },
    ],
    footerNote: "No account needed. Audio is never saved.",
    socketOnline: "Server online",
    socketOffline: "Offline / mock ready",
  },

  roles: {
    describer: "Describer",
    builder: "Builder",
    spectator: "Spectator",
    describerBlurb: "You see the finished room. Describe it clearly!",
    builderBlurb: "Listen carefully and build the room from the tray.",
  },

  lobby: {
    roomCodeLabel: "Room code",
    copyLink: "Copy invite link",
    copied: "Copied!",
    scanToJoin: "Scan on a phone to join",
    playersTitle: "Players",
    waitingPartner: "Waiting for a partner to join...",
    hostTag: "Host",
    readyTag: "Ready",
    notReadyTag: "Picking...",
    pickSceneTitle: "Choose a room",
    hostOnlyNote: "Only the host can change the room.",
    readyButton: "I'm ready!",
    waitingReady: "Ready! Waiting for partner...",
    needTwoPlayers: "Waiting for 2 players before starting.",
    objectsCount: (n: number) => `${n} items`,
    roundBadge: (n: number) => `Round ${n}`,
    spectatorNote: "You're watching as a spectator.",
  },

  countdown: {
    startingIn: "Starting in",
    go: "Build!",
  },

  timer: {
    paused: "Paused",
    announce30: "30 seconds left!",
    announce10: "10 seconds left!",
    remaining: (sec: string) => `Time remaining: ${sec}`,
  },

  board: {
    backWall: "BACK WALL (far side)",
    frontWall: "FRONT (door side)",
    leftEdge: "← LEFT",
    rightEdge: "RIGHT →",
    orientationHint: "Left and right mean left and right on the screen.",
    emptyBuildHint: "Pick an item below, then tap or drag onto a square.",
  },

  describer: {
    title: "Describe this room",
    subtitle: "Your partner cannot see this picture. Guide them step by step!",
    partnerPlaced: (n: number) =>
      n === 1 ? "Partner has placed 1 object" : `Partner has placed ${n} objects`,
    vocabTitle: "Try saying",
  },

  builder: {
    title: "Build the room",
    trayTitle: "Furniture tray",
    doneButton: "Done!",
    doneConfirmTitle: "Finish this round?",
    // The builder must never learn how many items the target has (the tray includes distractors).
    doneConfirmBody: (placed: number) =>
      `You placed ${placed} ${placed === 1 ? "object" : "objects"}. Ready to reveal both rooms?`,
    doneConfirmYes: "Reveal now!",
    doneConfirmNo: "Keep building",
    selectedLabel: "Selected",
    rotateButton: "Rotate",
    rotateKey: "R",
    removeButton: "Remove",
    removeKey: "Del",
    keyboardHint: "P places • Arrows move • R rotates • Del removes",
    placedAnnouncement: (item: string) =>
      `Placed ${item} near the middle. Use the arrow keys to move it.`,
    tapPlaceHint: "Tap a square to place",
    rotatePhoneTip: "Tip: turn your phone sideways for a bigger board.",
    invalidSpot: "Can't place here",
    stackReady: (supportLabel: string) => `Stack on ${supportLabel}`,
    trayEmpty: "All items placed!",
    hidePanel: "Hide chat",
    showPanel: "Chat",
  },

  reveal: {
    drumrollTitle: "Let's see...",
    drumrollSubtitle: "Time to compare both rooms!",
    whatSaw: (name: string) => `What ${name} saw`,
    whatBuilt: (name: string) => `What ${name} built`,
    overlayTitle: "Overlay diff",
    legendExact: "Spot on",
    legendClose: "Close",
    legendWrong: "Mismatch",
    scoreTitle: "Team Score",
    positionLabel: "Position",
    relationLabel: "Relations",
    skipButton: "Skip animation",
    nextRound: "Play next round (swap roles)",
    seeReplay: "See replay",
    homeButton: "Back home",
    starCheer: [
      "Warm-up complete — try naming an anchor next!",
      "Nice start! Add left/right details to level up.",
      "Great teamwork! Almost identical rooms!",
      "Nailed it! Master communicators!",
    ],
  },

  slots: {
    transcriptTitle: "Live transcript",
    transcriptEmpty: "Words spoken or typed during the round appear here.",
    typePlaceholder: "Type a message or clue...",
    send: "Send",
    micHold: "Hold to speak (Lane D)",
    micHint: "Placeholder slot — voice coming from Lane D",
    debriefTitle: "Coach Debrief",
    debriefLoading: "Writing your feedback...",
    debriefLoadingSlow: "Your coach is reading what you both said...",
    debriefLoadingSlower: "Almost there. Look at the two rooms above while you wait!",
    debriefSourceTemplate: "Instant feedback",
    debriefSourceLlm: "AI coach",
    debriefSaid: "Said:",
    debriefNoQuote: "Nothing specific recorded for this item.",
    debriefTryInstead: "Try instead:",
    debriefPraiseTitle: "What went well",
  },

  paused: {
    title: "Waiting for partner…",
    body: "The timer is paused for up to 60 seconds while they reconnect.",
  },
} as const;
