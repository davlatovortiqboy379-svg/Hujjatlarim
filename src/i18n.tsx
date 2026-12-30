import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { trackEvent } from './analytics';
import type { CategoryId } from './types';

export type AppLang = 'uz' | 'en' | 'ru';

const STORAGE_KEY = 'hujjatlarim_lang_v1';

interface CategoryCopy {
  title: string;
  shortTitle: string;
  emptyHint: string;
}

export interface TranslationDict {
  appName: string;
  pageTitle: string;
  categoriesLabel: string;
  managementLabel: string;
  categories: Record<CategoryId, CategoryCopy>;

  // Auth / welcome
  authSubtitle: string;
  authFeaturePrivate: string;
  authFeatureFamily: string;
  authFeatureSync: string;
  signInGoogle: string;
  signingIn: string;
  signInError: string;
  signInPopupBlocked: string;
  signInNetworkError: string;
  loading: string;
  googleAccount: string;

  // Header & navigation
  searchPlaceholder: string;
  searchAria: string;
  searchResults: string;
  clearSearch: string;
  createNewFamily: string;
  newFamilyShort: string;
  inviteCodeBtn: string;
  inviteMemberBtn: string;
  inviteShort: string;
  membersShort: string;
  joinShort: string;
  membersCount: (n: number) => string;
  personalVault: string;
  cloudVault: string;
  familyGroupLabel: (n: number) => string;
  documentsHeading: string;
  memberDocsHeading: (name: string) => string;
  ownDocsSub: string;
  sharedDocsSub: string;
  docCount: (n: number) => string;
  gridViewAria: string;
  listViewAria: string;
  shareCategoryBtn: string;
  addDocBtn: string;
  firstDocBtn: string;
  accessHistory: string;
  historyShort: string;
  familyShort: string;
  profileShort: string;
  youLabel: (name: string) => string;
  roleAdmin: string;
  roleMember: string;
  personalModeLabel: string;
  familyModeLabel: string;
  backToPersonalBtn: string;
  shareAllCategoriesBtn: string;
  revokeAllCategoriesBtn: string;
  sharedFoldersStatus: (shared: number, total: number) => string;
  noSharedWarningTitle: string;
  noSharedWarningBody: string;
  shareNowBtn: string;
  toastAllCategoriesGranted: (name: string) => string;
  toastAllCategoriesRevoked: (name: string) => string;
  allMembersTab: string;
  allMembersDocsHeading: (groupName: string) => string;
  allMembersDocsSub: string;
  groupShareTitle: string;
  groupShareDesc: string;
  groupShareConsentLabel: string;
  groupShareOnBadge: string;
  groupShareOffBadge: string;
  groupShareOnBtn: string;
  groupShareOffBtn: string;
  groupShareEnabledToast: string;
  groupShareDisabledToast: string;
  groupShareActiveBannerTitle: string;
  groupShareActiveBannerBody: string;
  manageGroupShareBtn: string;
  groupShareOffWarningTitle: string;
  groupShareOffWarningBody: string;

  // Right inspector & storage
  docInfoHeading: string;
  selectDocHint: string;
  fieldCategory: string;
  fieldDate: string;
  fieldSize: string;
  cloudStorageHeading: string;
  storageFooter: (mb: number) => string;
  usedLabel: string;
  filesStored: (n: number) => string;

  // Document card & lightbox
  openBtn: string;
  shareBtn: string;
  deleteBtn: string;
  confirmDeleteBtn: string;
  viewOnly: string;
  sharedWithCount: (n: number) => string;
  openFullscreenAria: (title: string) => string;
  shareAria: (title: string) => string;
  deleteAria: (title: string) => string;
  confirmDeleteAria: (title: string) => string;
  closeFullscreenAria: string;
  imageLoading: string;
  lightboxCloseHint: string;

  // Empty states
  nothingFoundTitle: string;
  nothingFoundBody: (q: string) => string;
  noSharedDocsTitle: string;
  noSharedDocsBody: (name: string) => string;
  emptyCategoryTitle: string;

  // Add document modal
  addModalTitle: string;
  fieldDocTitle: string;
  docTitlePlaceholder: string;
  optionalTag: string;
  notePlaceholder: string;
  fieldNote: string;
  fieldImage: string;
  pickImageTitle: string;
  pickImageSub: string;
  processingImage: string;
  replaceImage: string;
  cancelBtn: string;
  saveBtn: string;
  uploadingBtn: string;
  errTitleRequired: string;
  errImageRequired: string;
  errSaveFailed: string;
  errProcessImage: string;

  // Group modals
  closeModalAria: string;
  createGroupDesc: string;
  groupNameLabel: string;
  groupNamePlaceholder: string;
  groupNameRequired: string;
  createGroupSubmit: string;
  inviteModalTitle: string;
  inviteDesc: string;
  suggestedNameLabel: string;
  suggestedNamePlaceholder: string;
  roleLabel: string;
  roleMemberOption: string;
  roleAdminOption: string;
  createInviteBtn: string;
  creatingInviteBtn: string;
  inviteCreateFailed: string;
  inviteReady: string;
  codeLabel: string;
  copyLinkBtn: string;
  copyMessageBtn: string;
  shareInviteBtn: string;
  sendBtn: string;
  copiedBtn: string;
  linkShortBtn: string;
  inviteReadyMessageHint: string;
  pendingInvitesTitle: (n: number) => string;
  defaultMemberLabel: string;
  revokeInviteAria: string;
  joinModalTitle: string;
  joinCodeLabel: string;
  joinCodePlaceholder: string;
  checkingInvite: string;
  joinPreview: (group: string, role: string, by: string) => string;
  displayNameInGroupLabel: string;
  displayNamePlaceholder: string;
  joinBtn: string;
  joiningBtn: string;
  joinErrCode: string;
  joinErrName: string;
  joinErrFailed: string;
  manageGroupTitle: (name: string) => string;
  totalMembers: (n: number) => string;
  groupOwnerAria: string;
  youSuffix: string;
  removeMemberBtn: string;
  leaveGroupBtn: string;
  deleteGroupBtn: string;
  accountModalTitle: string;
  yourNameLabel: string;
  phoneOptionalLabel: string;
  saveProfileBtn: string;
  joinWithCodeBtn: string;
  signOutBtn: string;
  languageLabel: string;
  langUz: string;
  langEn: string;
  langRu: string;
  appLockSectionTitle: string;
  appLockStatusOn: string;
  appLockStatusOff: string;
  appLockOptionalHint: string;
  appLockEnableBtn: string;
  appLockChangeBtn: string;
  appLockDisableBtn: string;
  appLockNowBtn: string;
  appLockQuickAria: string;
  appLockCurrentLabel: string;
  appLockNewLabel: string;
  appLockConfirmLabel: string;
  appLockAutoLockLabel: string;
  appLockAutoLockOption: (mins: number) => string;
  appLockSaveBtn: string;
  appLockSavingBtn: string;
  appLockGateTitle: string;
  appLockGateSubtitle: string;
  appLockPasswordLabel: string;
  appLockPasswordPlaceholder: string;
  appLockShowPassword: string;
  appLockHidePassword: string;
  appLockUnlockBtn: string;
  appLockChecking: string;
  appLockEmptyError: string;
  appLockWrongError: string;
  appLockMinError: string;
  appLockMismatchError: string;
  appLockCooldownError: (sec: number) => string;
  appLockCooldownBtn: (sec: number) => string;
  appLockForgotResetBtn: string;
  appLockForgotFailed: string;
  appLockSavedToast: string;
  appLockUpdatedToast: string;
  appLockDisabledToast: string;
  appLockLockedToast: string;

  // Share & History modals
  shareDocTitle: string;
  shareCatTitle: string;
  tabPermissions: string;
  tabHistory: (n: number) => string;
  noGroupTitle: string;
  noGroupBody: string;
  noMembersTitle: string;
  noMembersBody: string;
  familyMemberLabel: string;
  durationLabel: string;
  durationDays: (days: number) => string;
  durationUnlimited: string;
  grantBtn: string;
  activeGrantsTitle: (n: number) => string;
  noActiveGrants: string;
  revokeBtn: string;
  noViewsTitle: string;
  noViewsBody: string;
  historyEmptyTitle: string;
  historyEmptyBody: string;
  historyViewedDoc: (title: string) => string;

  // PWA & Offline & ErrorBoundary
  installAppBtn: string;
  installShortBtn: string;
  installIosBtn: string;
  iosGuideTitle: string;
  iosStep1Prefix: string;
  iosStep1Bold: string;
  iosStep1Suffix: string;
  iosStep2Prefix: string;
  iosStep2Bold: string;
  iosStep2Suffix: string;
  gotItBtn: string;
  installPromptTitle: string;
  installPromptBody: string;
  installPromptBtn: string;
  installLaterBtn: string;
  androidGuideTitle: string;
  androidStep1Prefix: string;
  androidStep1Bold: string;
  androidStep1Suffix: string;
  androidStep2Prefix: string;
  androidStep2Bold: string;
  androidStep2Suffix: string;
  inAppGuideTitle: string;
  inAppStep1: string;
  inAppStep2: string;
  desktopGuideTitle: string;
  desktopStep1: string;
  desktopStep2: string;
  offlineBanner: string;
  quotaExceededTitle: string;
  unexpectedErrorTitle: string;
  quotaExceededBody: string;
  unexpectedErrorBody: string;
  reloadBtn: string;

  // Toasts
  toastSignedOut: string;
  toastSavedCloud: (title: string) => string;
  toastDeleted: (title: string) => string;
  toastGroupCreated: (name: string) => string;
  toastInviteCreated: string;
  toastInviteRevoked: string;
  toastJoinedGroup: (name: string) => string;
  toastRoleUpdated: string;
  toastMemberRemoved: (name: string) => string;
  toastLeftGroup: (name: string) => string;
  toastGroupDeleted: (name: string) => string;
  toastPermissionGranted: (name: string) => string;
  toastPermissionRevoked: string;
  toastProfileUpdated: string;
  dismissAlertAria: string;
  quotaDailyError: string;
  quotaTomorrowError: string;
  months: string[];
  expiredLabel: string;
  unlimitedLabel: string;
  expiresToday: string;
  expiresInDays: (days: number) => string;

  // Photo Studio (free client-side)
  photoStudioBtn: string;
  photoStudioTitle: string;
  studioTabSize: string;
  studioTabBg: string;
  studioTabOutfit: string;
  studioTabColor: string;
  studioTabSave: string;
  studioUploadTitle: string;
  studioUploadSub: string;
  studioChangePhoto: string;
  studioReset: string;
  studioRotate: string;
  studioGuideToggle: string;
  studioMovePhoto: string;
  studioMoveOutfit: string;
  studioZoom: string;
  studioBrightness: string;
  studioContrast: string;
  studioAutoEnhance: string;
  studioBgOriginal: string;
  studioBgWhite: string;
  studioBgLightBlue: string;
  studioBgPassportBlue: string;
  studioBgGray: string;
  studioBgCream: string;
  studioBgRed: string;
  studioBgStudioGray: string;
  studioBgCustom: string;
  studioBgSoftLight: string;
  studioBgHint: string;
  studioBgSensitivity: string;
  studioOutfitNone: string;
  studioOutfitMen: string;
  studioOutfitWomen: string;
  studioOutfitScale: string;
  studioOutfitY: string;
  studioOutfitX: string;
  studioOutfitHint: string;
  studioStyleFormal: string;
  studioStyleCasual: string;
  studioOutfitNames: {
    men_navy: string;
    men_gray: string;
    men_midnight_tie: string;
    men_black_suit: string;
    men_slate: string;
    men_polo_navy: string;
    men_oxford_sky: string;
    men_sweater_charcoal: string;
    women_royal_navy: string;
    women_emerald_blazer: string;
    women_burgundy: string;
    women_charcoal_suit: string;
    women_beige: string;
    women_knit_cream: string;
    women_denim_jacket: string;
    women_olive_cardigan: string;
  };
  studioDefaultTitle: (label: string) => string;
  studioSaveToVault: string;
  studioNextSave: string;
  studioDownloadJpg: string;
  studioDownloadSheet: string;
  studioSheetHint: string;
  studioNeedPhoto: string;
  studioDragHint: string;
  studioAnalyzing: string;
  studioAutoFit: string;
  studioAutoReady: string;
  studioTilt: string;
  studioBgEdge: string;
  studioBgSoftness: string;
  studioBrushMove: string;
  studioBrushErase: string;
  studioBrushRestore: string;
  studioBrushSize: string;
  studioBrushUndo: string;
  studioBrushClear: string;
  studioBrushHint: string;
  studioCompareOriginal: string;
  studioAutoMatchLight: string;
  studioFaceNotFound: string;
  studioFlip: string;
  studioLookOriginal: string;
  studioLookStudio: string;
  studioLookBright: string;
  studioLookCrisp: string;
  studioLookBw: string;
  studioAutoWB: string;
  studioWarmth: string;
  studioSaturation: string;
  studioSkinSmooth: string;
  studioClarity: string;
  studioVignette: string;
  studioColorPresetsLabel: string;
  studioJpgQuality: string;
  studioEstimatedSize: string;
  studioSheetGuides: string;
  studioSheetCountLabel: string;
  studioDownloadPng: string;
  studioCheckFrameOk: string;
  studioCheckTilt: string;
  studioCheckNoFace: string;
  studioCheckLightOk: string;
  studioCheckLightDark: string;
  studioCheckLightBright: string;
  studioCheckBgClean: string;
  studioCheckBgOrig: string;
  studioPresetDesc: {
    p3x4: string;
    passport: string;
    p2x2: string;
    pdv: string;
    p4x6: string;
    p9x16: string;
    p1x1: string;
  };
  studioCameraBtn: string;
  studioCameraTitle: string;
  studioCameraHint: string;
  studioCameraCapture: string;
  studioCameraSwitch: string;
  studioCameraTimer: string;
  studioCameraError: string;
  studioBgTransparent: string;
  studioBgEdgeShift: string;
  studioShadowsLift: string;
  studioAutoStudioBtn: string;
  studioTargetSizeLabel: string;
  studioTargetSizeAuto: string;
  studioSheetFormatLabel: string;
  studioDownloadPdfSheet: string;
  studioShareBtn: string;
  studioCheckHeadClose: string;
  studioCheckHeadFar: string;
  studioCheckLowRes: string;
  studioCheckSharpOk: string;
  studioSheetPreviewLabel: string;

  // Expiry Alerts (Feature 1)
  expiryFieldLabel: string;
  expiryAlertsTitle: string;
  expiryAlertsSummary: (expired: number, soon: number) => string;
  expiryExpiredBadge: string;
  expiryDaysLeftBadge: (days: number) => string;
  expiryExpiredDaysAgo: (days: number) => string;
  expiryShowAllBtn: (count: number) => string;
  expiryCollapseBtn: string;
  expiryOpenDocAria: (title: string) => string;

  // Quick-Copy Structured Fields (Feature 4)
  detailsSectionToggle: string;
  fieldDocNumber: string;
  docNumberPlaceholder: string;
  fieldPinfl: string;
  pinflPlaceholder: string;
  fieldIssuedDate: string;
  copyFieldAria: (label: string) => string;
  fieldCopied: string;
  quickCopyHeading: string;

  // Multi-page & PDF Export (Feature 2)
  pagesLabel: string;
  pageCounter: (current: number, total: number) => string;
  pagesCountBadge: (count: number) => string;
  addPageBtn: string;
  addPageLimitHint: (max: number) => string;
  removePageAria: (n: number) => string;
  movePageLeftAria: string;
  movePageRightAria: string;
  exportPdfBtn: string;
  exportingPdfBtn: string;
  pdfExportSuccess: string;
  pdfExportError: string;
  pageLoadingText: string;
  prevPageAria: string;
  nextPageAria: string;

  // CamScanner-style Document Scanner (Feature 3)
  scanDocBtn: string;
  scannerTitle: string;
  scannerSubtitle: string;
  scannerTakePhotoBtn: string;
  scannerPickGalleryBtn: string;
  scannerStepCrop: string;
  scannerStepFilter: string;
  scannerApplyCropBtn: string;
  scannerBackToCropBtn: string;
  scannerRotateBtn: string;
  scannerResetCornersBtn: string;
  scannerDragCornersHint: string;
  scannerFilterOriginal: string;
  scannerFilterEnhanced: string;
  scannerFilterBw: string;
  scannerFilterGray: string;
  scannerSaveScanBtn: string;
  scannerAddAsPageBtn: string;
  scannerProcessing: string;
  scannerErrLoad: string;

  // Upgraded Free Tools & Edit Metadata
  editDocBtn: string;
  editModalTitle: string;
  toastDocUpdated: (title: string) => string;
  copyAllBtn: string;
  addToCalendarBtn: string;
  calendarExportSuccess: string;
  scannerAutoDetectBtn: string;
  scannerAutoDetectedHint: string;
  scannerBrightness: string;
  scannerContrast: string;
  scannerCompareOriginal: string;
  sharePdfBtn: string;
  downloadImageBtn: string;
  zoomInAria: string;
  zoomOutAria: string;
  zoomResetAria: string;
  scanNextPageBtn: string;
  pinflCounter: (len: number) => string;
  expiryFilterAll: string;
  expiryFilterExpiring: string;
}

const UZ: TranslationDict = {
  appName: 'Hujjatlarim',
  pageTitle: 'Hujjatlarim — Shaxsiy hujjatlar ombori',
  categoriesLabel: "Bo'limlar",
  managementLabel: 'Boshqaruv',
  categories: {
    passports: {
      title: 'Pasportlar',
      shortTitle: 'Pasportlar',
      emptyHint: "Xorijga chiqish yoki ichki pasport rasmini shu bo'limda saqlang.",
    },
    birth_certs: {
      title: "Tug'ilganlik guvohnomalari",
      shortTitle: "Tug'ilganlik",
      emptyHint: "O'zingiz yoki oila a'zolaringizning tug'ilganlik guvohnomalarini qo'shing.",
    },
    marriage_certs: {
      title: 'Nikoh guvohnomalari',
      shortTitle: 'Nikoh',
      emptyHint: 'Nikoh qayd etilganlik haqidagi guvohnomalarni bu yerda tartiblang.',
    },
    diplomas: {
      title: 'Diplomlar va sertifikatlar',
      shortTitle: 'Diplomlar',
      emptyHint: "O'quv yurtlari diplomlari, attestatlar va malaka sertifikatlarini saqlang.",
    },
    property: {
      title: 'Mulk hujjatlari',
      shortTitle: 'Mulk',
      emptyHint: 'Uy-joy kadastr, shartnoma yoki avtomobil hujjatlarini saqlang.',
    },
    photos: {
      title: 'Fotosuratlar',
      shortTitle: 'Fotosuratlar',
      emptyHint: "Hujjatlar uchun 3×4, vizaga mo'ljallangan yoki muhim suratlarni joylang.",
    },
    other: {
      title: 'Boshqa muhim hujjatlar',
      shortTitle: 'Boshqa',
      emptyHint: "Guvohnomalar, sug'urta polislari va boshqa muhim qog'ozlar uchun.",
    },
  },
  authSubtitle:
    "Shaxsiy va oilaviy hujjatlaringiz uchun xavfsiz bulutli ombor. Turli telefonlardan kirib, oila a'zolaringiz bilan muddatli ruxsat bilan ulashing.",
  authFeaturePrivate: 'Har kimning hujjati standart holatda yopiq',
  authFeatureFamily: 'Oila guruhi va muddatli ruxsat berish',
  authFeatureSync: 'Barcha telefonlarda real vaqtda sinxronlash',
  signInGoogle: 'Google orqali kirish',
  signingIn: 'Kirilmoqda...',
  signInError: "Google orqali kirib bo'lmadi. Iltimos, qayta urinib ko'ring.",
  signInPopupBlocked: "Kirish oynasi brauzer tomonidan bloklandi. Qalqib chiquvchi oynalarga (popup) ruxsat berib, qayta urinib ko'ring.",
  signInNetworkError: "Internet aloqasini tekshiring va qayta urinib ko'ring.",
  loading: 'Yuklanmoqda...',
  googleAccount: 'Google akkaunt',
  searchPlaceholder: "Hujjat nomi yoki izoh bo'yicha qidiring...",
  searchAria: 'Hujjatlar ichida qidirish',
  searchResults: 'Qidiruv natijalari',
  clearSearch: 'Qidiruvni tozalash',
  createNewFamily: 'Yangi oila yarating',
  newFamilyShort: 'Yangi oila',
  inviteCodeBtn: 'Taklif kodi',
  inviteMemberBtn: "A'zo taklif qilish",
  inviteShort: 'Taklif',
  membersShort: "A'zolar",
  joinShort: "Qo'shilish",
  membersCount: (n) => `${n} nafar`,
  personalVault: 'Shaxsiy ombor',
  cloudVault: 'Bulutli ombor',
  familyGroupLabel: (n) => `Oila guruhi · ${n} a'zo`,
  documentsHeading: 'Hujjatlar',
  memberDocsHeading: (name) => `${name} — hujjatlari`,
  ownDocsSub: 'Barcha shaxsiy va oilaviy hujjatlaringiz bulutda xavfsiz sinxronlangan',
  sharedDocsSub: "Oila a'zolarining barcha ochiq hujjatlari real vaqtda ko'rsatilmoqda",
  docCount: (n) => `${n} ta hujjat`,
  gridViewAria: "To'r ko'rinishi",
  listViewAria: "Ro'yxat ko'rinishi",
  shareCategoryBtn: "Bo'limga ruxsat",
  addDocBtn: "Hujjat qo'shish",
  firstDocBtn: "Birinchi hujjatni qo'shish",
  accessHistory: 'Kirish tarixi',
  historyShort: 'Tarix',
  familyShort: 'Oila',
  profileShort: 'Profil',
  youLabel: (name) => `Siz (${name})`,
  roleAdmin: 'Admin',
  roleMember: "A'zo",
  personalModeLabel: 'Shaxsiy',
  familyModeLabel: 'Oila',
  backToPersonalBtn: 'Shaxsiy akkauntga qaytish',
  shareAllCategoriesBtn: "Barcha bo'limlarni ulashish",
  revokeAllCategoriesBtn: 'Barchasini yopish',
  sharedFoldersStatus: (shared, total) => `${shared}/${total} bo'lim ochiq`,
  noSharedWarningTitle: "Oila a'zolariga hujjatlaringiz yopiq",
  noSharedWarningBody:
    "Bitta tugma bilan barcha hujjatlaringizni guruhdagi hamma a'zolarga real vaqtda ochishingiz mumkin.",
  shareNowBtn: 'Ulashish',
  toastAllCategoriesGranted: (name) => `${name} uchun barcha bo'limlar ochildi`,
  toastAllCategoriesRevoked: (name) => `${name} uchun bo'lim ruxsatlari yopildi`,
  allMembersTab: 'Barchasi',
  allMembersDocsHeading: (groupName) => `${groupName} — barcha hujjatlar`,
  allMembersDocsSub: "Guruhdagi barcha a'zolarning ochiq hujjatlari real vaqtda bir joyda",
  groupShareTitle: "Guruhga barcha hujjatlarni ko'rsatish",
  groupShareDesc:
    "Yoqilgan bo'lsa, guruhdagi hozirgi va yangi qo'shiladigan barcha a'zolar sizning hamma hujjatlaringizni real vaqtda ko'ra oladi.",
  groupShareConsentLabel:
    "Guruhga qo'shilganda barcha hujjatlarimni guruhdagi barcha a'zolarga ko'rsatish",
  groupShareOnBadge: 'Hammaga ochiq',
  groupShareOffBadge: 'Shaxsiy',
  groupShareOnBtn: 'Yoqish',
  groupShareOffBtn: 'Yopish',
  groupShareEnabledToast: "Endi barcha hujjatlaringiz guruh a'zolariga real vaqtda ko'rinadi",
  groupShareDisabledToast: "Hujjatlaringiz guruh a'zolaridan yopildi",
  groupShareActiveBannerTitle: "Guruh bo'ylab ulashish yoqilgan",
  groupShareActiveBannerBody:
    "Guruhdagi barcha a'zolar sizning hamma hujjatlaringizni real vaqtda ko'ra oladi. Boshqarish uchun a'zolar oynasiga o'ting.",
  manageGroupShareBtn: 'Guruh ruxsati',
  groupShareOffWarningTitle: "Sizning hujjatlaringiz guruhdan yopilgan",
  groupShareOffWarningBody:
    "Boshqa a'zolar sizning hujjatlaringizni ko'rishi uchun bitta umumiy ruxsatni yoqing.",
  docInfoHeading: 'Hujjat haqida',
  selectDocHint: "Biror hujjatni tanlang — batafsil ma'lumot shu yerda ko'rinadi",
  fieldCategory: "Bo'lim",
  fieldDate: 'Sana',
  fieldSize: 'Hajm',
  cloudStorageHeading: 'Bulutli xotira',
  storageFooter: (mb) => `${mb} MB gacha ko'rsatkich · bulutda sinxronlangan`,
  usedLabel: 'band',
  filesStored: (n) => `${n} ta fayl saqlangan`,
  openBtn: 'Ochish',
  shareBtn: 'Ruxsat',
  deleteBtn: "O'chirish",
  confirmDeleteBtn: 'Yana bosing',
  viewOnly: "Faqat ko'rish",
  sharedWithCount: (n) => `${n} a'zoga ochiq`,
  openFullscreenAria: (t) => `${t} hujjatini to'liq ekranda ko'rish`,
  shareAria: (t) => `${t} hujjatiga ruxsat berish`,
  deleteAria: (t) => `${t} hujjatini o'chirish`,
  confirmDeleteAria: (t) => `${t} hujjatini o'chirishni tasdiqlash`,
  closeFullscreenAria: "To'liq ekranni yopish",
  imageLoading: 'Rasm yuklanmoqda...',
  lightboxCloseHint: "Yopish uchun Esc tugmasini bosing yoki tashqariga chertsangiz bo'ladi",
  nothingFoundTitle: 'Hech narsa topilmadi',
  nothingFoundBody: (q) => `«${q}» so'rovi bo'yicha mos hujjat yo'q.`,
  noSharedDocsTitle: "Ruxsat berilgan hujjatlar yo'q",
  noSharedDocsBody: (name) =>
    `${name}ning hujjatlari yopiq. U sizga ruxsat berganda shu yerda ko'rinadi.`,
  emptyCategoryTitle: "Bu bo'limda hali hujjat yo'q",
  addModalTitle: "Yangi hujjat qo'shish",
  fieldDocTitle: 'Hujjat nomi',
  docTitlePlaceholder: 'Masalan: ID-karta old tomoni',
  optionalTag: '(ixtiyoriy)',
  notePlaceholder: 'Amal qilish muddati, seriya raqami yoki qisqa eslatma...',
  fieldNote: 'Izoh',
  fieldImage: 'Hujjat rasmi',
  pickImageTitle: 'Rasm tanlang yoki shu yerga tashlang',
  pickImageSub: 'JPG, PNG yoki WebP · avtomatik JPEG ga kichraytiriladi',
  processingImage: 'Rasm kichraytirilmoqda...',
  replaceImage: 'Almashtirish',
  cancelBtn: 'Bekor qilish',
  saveBtn: 'Saqlash',
  uploadingBtn: 'Yuklanmoqda...',
  errTitleRequired: 'Iltimos, hujjat nomini kiriting.',
  errImageRequired: 'Iltimos, hujjat rasmini (JPG, PNG yoki WebP) tanlang.',
  errSaveFailed: "Hujjatni saqlab bo'lmadi.",
  errProcessImage: 'Rasmni qayta ishlashda xatolik yuz berdi.',
  closeModalAria: 'Oynani yopish',
  createGroupDesc:
    "Guruh yaratganingizdan so'ng siz avtomatik ravishda Admin bo'lasiz. Guruhga qo'shilgan barcha a'zolar bir-birining ochiq hujjatlarini real vaqtda ko'ra oladi.",
  groupNameLabel: 'Oila guruhi nomi',
  groupNamePlaceholder: 'Masalan: Karimovlar oilasi',
  groupNameRequired: 'Iltimos, oila guruhiga nom bering.',
  createGroupSubmit: 'Guruh yaratish',
  inviteModalTitle: "A'zo taklif qilish",
  inviteDesc:
    "Bir martalik taklif havolasi yarating va oila a'zoyingizga yuboring. U qo'shilishi bilan guruhdagi barcha a'zolarning ochiq hujjatlarini real vaqtda ko'ra oladi.",
  suggestedNameLabel: 'Ism / murojaat (ixtiyoriy)',
  suggestedNamePlaceholder: 'Masalan: Oyingiz',
  roleLabel: 'Rol',
  roleMemberOption: "A'zo (barcha guruh hujjatlarini ko'radi)",
  roleAdminOption: "Admin (guruhni boshqaradi)",
  createInviteBtn: 'Taklif havolasi yaratish',
  creatingInviteBtn: 'Yaratilmoqda...',
  inviteCreateFailed: "Taklif havolasini yaratib bo'lmadi. Qayta urinib ko'ring.",
  inviteReady: 'Taklif tayyor',
  codeLabel: 'Kod',
  copyLinkBtn: 'Havolani nusxalash',
  copyMessageBtn: 'Xabarni nusxalash',
  shareInviteBtn: 'Tayyor taklifni yuborish',
  sendBtn: 'Yuborish',
  copiedBtn: 'Nusxalandi',
  linkShortBtn: 'Havola',
  inviteReadyMessageHint: "Tayyor xabar (istalgan ilovadan yuboring):",
  pendingInvitesTitle: (n) => `Kutilayotgan takliflar (${n})`,
  defaultMemberLabel: "Oila a'zosi",
  revokeInviteAria: 'Taklifni bekor qilish',
  joinModalTitle: "Oila guruhiga qo'shilish",
  joinCodeLabel: 'Taklif kodi',
  joinCodePlaceholder: 'Masalan: K7M4P9',
  checkingInvite: 'Taklif tekshirilmoqda...',
  joinPreview: (group, role, by) => `Guruh: ${group} · Rol: ${role} · Taklif qildi: ${by}`,
  displayNameInGroupLabel: "Guruhda ko'rinadigan ismingiz",
  displayNamePlaceholder: 'Masalan: Oyingiz yoki Dilnoza',
  joinBtn: "Qo'shilish",
  joiningBtn: "Qo'shilmoqda...",
  joinErrCode: 'Taklif kodini kiriting.',
  joinErrName: 'Iltimos, ismingizni kiriting.',
  joinErrFailed: "Taklifni qabul qilib bo'lmadi.",
  manageGroupTitle: (name) => `${name} — a'zolar`,
  totalMembers: (n) => `Jami ${n} nafar a'zo`,
  groupOwnerAria: 'Guruh egasi',
  youSuffix: '(siz)',
  removeMemberBtn: 'Chiqarish',
  leaveGroupBtn: 'Guruhdan chiqish',
  deleteGroupBtn: "Guruhni o'chirish",
  accountModalTitle: 'Akkaunt va profil',
  yourNameLabel: 'Ismingiz',
  phoneOptionalLabel: "Telefon raqam (ixtiyoriy, faqat siz ko'rasiz)",
  saveProfileBtn: 'Profilni saqlash',
  joinWithCodeBtn: "Taklif kodi bilan qo'shilish",
  signOutBtn: 'Akkauntdan chiqish',
  languageLabel: 'Ilova tili',
  langUz: "O'zbekcha",
  langEn: 'English',
  langRu: 'Русский',
  appLockSectionTitle: 'Kirish paroli (ixtiyoriy)',
  appLockStatusOn: 'Parol faol',
  appLockStatusOff: "O'rnatilmagan",
  appLockOptionalHint:
    "Xohlasangiz, ilovaga kirishda so'raladigan qo'shimcha parol yoki PIN-kod o'rnatishingiz mumkin. Parol faqat shifrlangan (PBKDF2) ko'rinishda saqlanadi.",
  appLockEnableBtn: "Parol o'rnatish",
  appLockChangeBtn: "Parolni o'zgartirish",
  appLockDisableBtn: "Parolni o'chirish",
  appLockNowBtn: 'Hozir qulflash',
  appLockQuickAria: 'Ilovani qulflash',
  appLockCurrentLabel: 'Hozirgi parol',
  appLockNewLabel: 'Yangi parol yoki PIN (4–64 belgi)',
  appLockConfirmLabel: 'Parolni tasdiqlang',
  appLockAutoLockLabel: 'Avtomatik qulflash vaqti',
  appLockAutoLockOption: (mins) =>
    mins === 0 ? 'Faqat ilova ochilganda' : `${mins} daqiqa harakatsizlikdan keyin`,
  appLockSaveBtn: 'Parolni saqlash',
  appLockSavingBtn: 'Saqlanmoqda...',
  appLockGateTitle: 'Ilova qulflangan',
  appLockGateSubtitle: 'Hujjatlaringizni ochish uchun shaxsiy kirish parolingizni kiriting.',
  appLockPasswordLabel: 'Kirish paroli',
  appLockPasswordPlaceholder: 'Parol yoki PIN-kod',
  appLockShowPassword: "Parolni ko'rsatish",
  appLockHidePassword: 'Parolni yashirish',
  appLockUnlockBtn: 'Ochish',
  appLockChecking: 'Tekshirilmoqda...',
  appLockEmptyError: 'Iltimos, parolni kiriting.',
  appLockWrongError: "Parol noto'g'ri. Qayta urinib ko'ring.",
  appLockMinError: "Parol kamida 4 ta belgidan iborat bo'lishi kerak.",
  appLockMismatchError: "Kiritilgan parollar bir xil emas.",
  appLockCooldownError: (sec) =>
    `Juda ko'p noto'g'ri urinish. ${sec} soniyadan keyin qayta urinib ko'ring.`,
  appLockCooldownBtn: (sec) => `${sec} soniya kuting...`,
  appLockForgotResetBtn: 'Parolni unutdingizmi? Google bilan tasdiqlab o‘chirish',
  appLockForgotFailed: 'Google tasdiqlash bekor qilindi yoki xatolik yuz berdi.',
  appLockSavedToast: "Kirish paroli o'rnatildi",
  appLockUpdatedToast: 'Qulflash sozlamasi yangilandi',
  appLockDisabledToast: "Kirish paroli o'chirildi",
  appLockLockedToast: 'Ilova qulflandi',
  shareDocTitle: 'Hujjatga ruxsat berish',
  shareCatTitle: "Bo'limga ruxsat berish",
  tabPermissions: 'Ruxsatlar',
  tabHistory: (n) => `Kirish tarixi (${n})`,
  noGroupTitle: 'Avval oila guruhini yarating',
  noGroupBody: "Hujjatni ulashish uchun oila guruhi va unda a'zolar bo'lishi kerak.",
  noMembersTitle: "Guruhda hali boshqa a'zo yo'q",
  noMembersBody: "Oila a'zoyingizga taklif havolasi yuboring.",
  familyMemberLabel: "Oila a'zosi",
  durationLabel: 'Amal qilish muddati',
  durationDays: (days) => `${days} kun`,
  durationUnlimited: 'Muddatsiz',
  grantBtn: 'Ruxsat berish',
  activeGrantsTitle: (n) => `Faol ruxsatlar (${n})`,
  noActiveGrants: "Hozircha hech kimga ruxsat berilmagan. Boshqalar buni ko'ra olmaydi.",
  revokeBtn: 'Bekor qilish',
  noViewsTitle: "Hali hech kim ko'rmagan",
  noViewsBody: "Oila a'zolaringiz bu hujjatni ochganda, sana va ism shu yerda qayd etiladi.",
  historyEmptyTitle: "Kirish tarixi bo'sh",
  historyEmptyBody: "Oila a'zolari sizning hujjatlaringizni ko'rganda bu yerda aks etadi.",
  historyViewedDoc: (title) => `«${title}» hujjatini ko'rdi`,
  installAppBtn: "Ilovani o'rnatish",
  installShortBtn: "O'rnatish",
  installIosBtn: "iPhone'ga o'rnatish",
  iosGuideTitle: "Bosh ekranga qo'shish",
  iosStep1Prefix: 'Safari pastki panelidagi ',
  iosStep1Bold: 'Ulashish',
  iosStep1Suffix: ' tugmasini bosing.',
  iosStep2Prefix: "Ro'yxatdan ",
  iosStep2Bold: "Bosh ekranga qo'shish",
  iosStep2Suffix: ' bandini tanlang va tasdiqlang.',
  gotItBtn: 'Tushunarli',
  installPromptTitle: 'Hujjatlarim ilovasini yuklab oling',
  installPromptBody:
    "Telefoningiz bosh ekraniga ilova sifatida o'rnating — tez ochiladi va internetsiz ham ko'rish mumkin.",
  installPromptBtn: 'Yuklab olish',
  installLaterBtn: 'Keyinroq',
  androidGuideTitle: "Android telefoniga o'rnatish",
  androidStep1Prefix: 'Yuqori o‘ng burchakdagi ',
  androidStep1Bold: '⋮ (Menyu)',
  androidStep1Suffix: ' tugmasini bosing.',
  androidStep2Prefix: "Ro'yxatdan ",
  androidStep2Bold: "Ilovani o'rnatish",
  androidStep2Suffix: " yoki «Bosh ekranga qo'shish» bandini tanlang.",
  inAppGuideTitle: 'Brauzerda oching',
  inAppStep1:
    "Ilova hozir Telegram/Instagram ichida ochilgan. Yuqori burchakdagi menyu (⋮ yoki …) orqali «Brauzerda ochish» (Chrome yoki Safari) ni tanlang.",
  inAppStep2:
    "Shundan so'ng «Ilovani o'rnatish» / «Bosh ekranga qo'shish» tugmasi orqali telefonga app sifatida o'rnatishingiz mumkin.",
  desktopGuideTitle: "Kompyuterga o'rnatish",
  desktopStep1:
    "Brauzer manzil satrining o'ng tomonidagi «O'rnatish» (kompyuter/yuklash) belgisini bosing.",
  desktopStep2: "Tasdiqlang — Hujjatlarim alohida ilova sifatida ochiladi.",
  offlineBanner: "Oflayn rejim — ma'lumotlar qurilmada saqlanmoqda",
  quotaExceededTitle: 'Kunlik limit tugadi',
  unexpectedErrorTitle: 'Xatolik yuz berdi',
  quotaExceededBody:
    "Bulutli ma'lumotlar bazasining bepul kunlik limiti tugadi. Limit ertaga (Tinch okeani vaqti bilan yarim tunda) yangilanadi.",
  unexpectedErrorBody:
    "Ma'lumotlarni yuklashda muammo yuz berdi. Sahifani yangilab qayta urinib ko'ring.",
  reloadBtn: 'Sahifani yangilash',
  toastSignedOut: 'Akkauntdan chiqdingiz',
  toastSavedCloud: (title) => `«${title}» bulutga saqlandi`,
  toastDeleted: (title) => `«${title}» o'chirildi`,
  toastGroupCreated: (name) => `«${name}» guruhi yaratildi`,
  toastInviteCreated: 'Taklif havolasi yaratildi',
  toastInviteRevoked: 'Taklif bekor qilindi',
  toastJoinedGroup: (name) => `«${name}» guruhiga qo'shildingiz`,
  toastRoleUpdated: "A'zo roli yangilandi",
  toastMemberRemoved: (name) => `${name} guruhdan chiqarildi`,
  toastLeftGroup: (name) => `«${name}» guruhidan chiqdingiz`,
  toastGroupDeleted: (name) => `«${name}» o'chirildi`,
  toastPermissionGranted: (name) => `${name} uchun ruxsat berildi`,
  toastPermissionRevoked: 'Ruxsat bekor qilindi',
  toastProfileUpdated: 'Profil yangilandi',
  dismissAlertAria: 'Xabarni yopish',
  quotaDailyError: "Bulutli bazaning kunlik limiti tugadi. Ertaga qayta urinib ko'ring.",
  quotaTomorrowError: 'Bulutli bazaning kunlik limiti tugadi. Limit ertaga yangilanadi.',
  months: [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentabr',
    'oktabr',
    'noyabr',
    'dekabr',
  ],
  expiredLabel: 'Muddati tugagan',
  unlimitedLabel: 'Muddatsiz',
  expiresToday: 'Bugun tugaydi',
  expiresInDays: (days) => `${days} kun qoldi`,
  photoStudioBtn: 'Surat tayyorlash',
  photoStudioTitle: 'Surat tayyorlash studiyasi',
  studioTabSize: "O'lcham",
  studioTabBg: 'Orqa fon',
  studioTabOutfit: 'Kiyim',
  studioTabColor: 'Rang',
  studioTabSave: 'Saqlash',
  studioUploadTitle: "O'zingizning suratingizni yuklang",
  studioUploadSub: 'Har qanday fondagi suratdan avtomatik kesib, yuz va kiyimni moslab beradi',
  studioChangePhoto: 'Boshqa rasm',
  studioReset: 'Tiklash',
  studioRotate: 'Aylantirish',
  studioGuideToggle: 'Yuz chizig‘i',
  studioMovePhoto: 'Rasmni surish',
  studioMoveOutfit: 'Kiyimni surish',
  studioZoom: 'Yaqinlashtirish',
  studioBrightness: 'Yorug‘lik',
  studioContrast: 'Kontrast',
  studioAutoEnhance: 'Avtomatik tiniqlashtirish',
  studioBgOriginal: 'Asl fon',
  studioBgWhite: 'Oq',
  studioBgLightBlue: 'Och ko‘k',
  studioBgPassportBlue: 'Pasport ko‘k',
  studioBgGray: 'Och kulrang',
  studioBgCream: 'Qaymoqrang',
  studioBgRed: 'Klassik qizil',
  studioBgStudioGray: 'Studiya kulrang',
  studioBgCustom: 'Boshqa rang',
  studioBgSoftLight: 'Yumshoq studiya yorug‘ligi',
  studioBgHint: 'Orqa fon qurilmangizda bepul ajratiladi. Mayda joylarni cho‘tka bilan to‘g‘rilashingiz mumkin.',
  studioBgSensitivity: 'Fonni ajratish sezgirligi',
  studioOutfitNone: 'Kiyimsiz',
  studioOutfitMen: 'Erkaklar',
  studioOutfitWomen: 'Ayollar',
  studioOutfitScale: "Kiyim o'lchami",
  studioOutfitY: 'Yuqoriga / pastga',
  studioOutfitX: 'Chapga / o‘ngga',
  studioOutfitHint: 'Yelkangizga moslab sudrang yoki pastdagi slayderlardan foydalaning.',
  studioStyleFormal: 'Rasmiy',
  studioStyleCasual: 'Norasmiy',
  studioOutfitNames: {
    men_navy: "To'q ko'k kostyum",
    men_gray: 'Kulrang kostyum',
    men_midnight_tie: 'Bordo galstukli kostyum',
    men_black_suit: 'Qora klassik kostyum',
    men_slate: 'Moviy smart pidjak',
    men_polo_navy: "To'q ko'k polo",
    men_oxford_sky: 'Osmon ko‘k ko‘ylak',
    men_sweater_charcoal: 'Kulrang sviter',
    women_royal_navy: "To'q ko'k blazer",
    women_emerald_blazer: 'Zumrad yashil blazer',
    women_burgundy: 'Bordo rasmiy jaket',
    women_charcoal_suit: 'Grafit biznes jaket',
    women_beige: 'Bej smart jaket',
    women_knit_cream: 'Qaymoqrang sviter',
    women_denim_jacket: 'Jinsi kurtka',
    women_olive_cardigan: 'Zaytun kardigan',
  },
  studioDefaultTitle: (label) => `${label} hujjat surati`,
  studioSaveToVault: 'Fotosuratlarga saqlash',
  studioNextSave: 'Saqlash / Yuklab olish',
  studioDownloadJpg: 'Yuklab olish (JPG)',
  studioDownloadSheet: '10×15 bosma varaq (6×)',
  studioSheetHint: 'Chop etish uchun tanlangan suratlar bitta 10×15 sm varaqda joylanadi.',
  studioNeedPhoto: 'Avval surat yuklang.',
  studioDragHint: 'Rasmni barmoq yoki sichqoncha bilan kerakli joyga suring',
  studioAnalyzing: 'Yuz va fon avtomatik moslanmoqda…',
  studioAutoFit: 'Avtomatik moslash',
  studioAutoReady: 'Yuz aniqlandi — o‘lcham va kiyim avtomatik moslandi',
  studioTilt: 'Boshni tekislash',
  studioBgEdge: 'Chegara aniqligi',
  studioBgSoftness: 'Chegara yumshoqligi',
  studioBrushMove: 'Surish',
  studioBrushErase: 'O‘chirish',
  studioBrushRestore: 'Tiklash',
  studioBrushSize: 'Cho‘tka o‘lchami',
  studioBrushUndo: 'Orqaga',
  studioBrushClear: 'Tuzatishni tozalash',
  studioBrushHint: 'Qolgan fonni o‘chirish yoki kesilib ketgan qismni tiklash uchun rasm ustidan bo‘yang.',
  studioCompareOriginal: 'Asl rasm',
  studioAutoMatchLight: 'Yorug‘likni kiyimga moslash',
  studioFaceNotFound: 'Yuz aniq topilmadi — rasm va kiyimni qo‘lda surib moslashingiz mumkin.',
  studioFlip: 'Aks ettirish',
  studioLookOriginal: 'Asl',
  studioLookStudio: 'Studiya',
  studioLookBright: 'Yorqin',
  studioLookCrisp: 'Tiniq',
  studioLookBw: 'Oq-qora',
  studioAutoWB: 'Avtomatik oq rang balansi',
  studioWarmth: 'Rang harorati',
  studioSaturation: 'Rang jonliligi',
  studioSkinSmooth: 'Teri yumshatish',
  studioClarity: 'Tiniqlik',
  studioVignette: 'Studiya vinetkasi',
  studioColorPresetsLabel: 'Rang uslublari',
  studioJpgQuality: 'JPG sifati',
  studioEstimatedSize: 'Taxminiy hajm',
  studioSheetGuides: 'Kesish chiziqlari',
  studioSheetCountLabel: '10×15 varaqdagi soni',
  studioDownloadPng: 'Yuklab olish (PNG — tiniq)',
  studioCheckFrameOk: 'Yuz joyida',
  studioCheckTilt: 'Bosh biroz qiyshaygan',
  studioCheckNoFace: 'Qo‘lda moslang',
  studioCheckLightOk: 'Yorug‘lik yaxshi',
  studioCheckLightDark: 'Biroz qorong‘i',
  studioCheckLightBright: 'Biroz yorug‘',
  studioCheckBgClean: 'Fon almashtirilgan',
  studioCheckBgOrig: 'Asl fon',
  studioPresetDesc: {
    p3x4: 'Hujjat va anketalar uchun',
    passport: 'Pasport va viza (35×45 mm)',
    p2x2: 'AQSh viza (51×51 mm)',
    pdv: 'Green Card / DV Lottery (600×600 px)',
    p4x6: 'Katta hujjat surati',
    p9x16: 'Telefon / story formati',
    p1x1: 'Profil va ruxsatnoma',
  },
  studioCameraBtn: 'Kamera',
  studioCameraTitle: 'Jonli portret kamera',
  studioCameraHint: 'Yuzingizni oval ichiga joylab suratga oling',
  studioCameraCapture: 'Suratga olish',
  studioCameraSwitch: 'Kamerani almashtirish',
  studioCameraTimer: '3 soniyalik taymer',
  studioCameraError: 'Kameraga ruxsat berilmadi yoki kamera topilmadi. Galereyadan rasm tanlashingiz mumkin.',
  studioBgTransparent: 'Shaffof',
  studioBgEdgeShift: 'Qirra siljishi',
  studioShadowsLift: 'Soyalarni ochish',
  studioAutoStudioBtn: 'Avto studiya tuzatish',
  studioTargetSizeLabel: 'Portal hajm chegarasi',
  studioTargetSizeAuto: 'Avto',
  studioSheetFormatLabel: 'Bosma varaq formati',
  studioDownloadPdfSheet: 'PDF varaq (1:1)',
  studioShareBtn: 'Ulashish',
  studioCheckHeadClose: 'Bosh juda yaqin',
  studioCheckHeadFar: 'Bosh juda uzoq',
  studioCheckLowRes: 'Sifat pastroq',
  studioCheckSharpOk: 'Sifat yuqori',
  studioSheetPreviewLabel: 'Chop etish ko‘rinishi',
  expiryFieldLabel: 'Amal qilish muddati',
  expiryAlertsTitle: 'Muddati yaqinlashgan hujjatlar',
  expiryAlertsSummary: (expired, soon) => {
    const parts: string[] = [];
    if (expired > 0) parts.push(`${expired} ta muddati tugagan`);
    if (soon > 0) parts.push(`${soon} ta tez orada tugaydi`);
    return parts.join(' · ');
  },
  expiryExpiredBadge: 'Muddati tugagan',
  expiryDaysLeftBadge: (days) => (days === 0 ? 'Bugun tugaydi' : `${days} kun qoldi`),
  expiryExpiredDaysAgo: (days) => `${days} kun oldin tugagan`,
  expiryShowAllBtn: (count) => `Barchasini ko'rish (${count})`,
  expiryCollapseBtn: 'Yig‘ish',
  expiryOpenDocAria: (title) => `${title} hujjatini ochish`,

  detailsSectionToggle: 'Qo‘shimcha ma’lumotlar (seriya, JSHSHIR, muddat)',
  fieldDocNumber: 'Seriya / Raqam',
  docNumberPlaceholder: 'Masalan: AA 1234567',
  fieldPinfl: 'JSHSHIR (PINFL)',
  pinflPlaceholder: '14 ta raqam',
  fieldIssuedDate: 'Berilgan sana',
  copyFieldAria: (label) => `${label} qiymatini nusxalash`,
  fieldCopied: 'Nusxalandi',
  quickCopyHeading: 'Tez nusxa olish',

  pagesLabel: 'Sahifalar',
  pageCounter: (current, total) => `${current} / ${total}`,
  pagesCountBadge: (count) => `${count} sahifa`,
  addPageBtn: 'Sahifa qo‘shish',
  addPageLimitHint: (max) => `Maksimal ${max} ta sahifa`,
  removePageAria: (n) => `${n}-sahifani o‘chirish`,
  movePageLeftAria: 'Oldinga surish',
  movePageRightAria: 'Keyinga surish',
  exportPdfBtn: 'PDF yuklab olish',
  exportingPdfBtn: 'PDF tayyorlanmoqda…',
  pdfExportSuccess: 'PDF fayl yuklab olindi',
  pdfExportError: 'PDF yaratib bo‘lmadi.',
  pageLoadingText: 'Sahifa yuklanmoqda…',
  prevPageAria: 'Oldingi sahifa',
  nextPageAria: 'Keyingi sahifa',

  scanDocBtn: 'Skanerlash',
  scannerTitle: 'Hujjat skaneri',
  scannerSubtitle: 'Burchaklarni tekislash va oq-qora / tiniq filtr (bepul, oflayn)',
  scannerTakePhotoBtn: 'Kamera bilan olish',
  scannerPickGalleryBtn: 'Galereyadan tanlash',
  scannerStepCrop: '1. Burchaklar',
  scannerStepFilter: '2. Filtr',
  scannerApplyCropBtn: 'Tekislash',
  scannerBackToCropBtn: 'Burchaklarni tuzatish',
  scannerRotateBtn: 'Aylantirish',
  scannerResetCornersBtn: 'Tiklash',
  scannerDragCornersHint: '4 ta ko‘k nuqtani hujjat burchaklariga suring',
  scannerFilterOriginal: 'Asl',
  scannerFilterEnhanced: 'Tiniq rang',
  scannerFilterBw: 'Oq-qora',
  scannerFilterGray: 'Kulrang',
  scannerSaveScanBtn: 'Skanerni ishlatish',
  scannerAddAsPageBtn: 'Sahifa sifatida qo‘shish',
  scannerProcessing: 'Qayta ishlanmoqda…',
  scannerErrLoad: 'Rasmni ochib bo‘lmadi. Boshqa rasm tanlang.',

  editDocBtn: 'Tahrirlash',
  editModalTitle: 'Hujjat ma’lumotlarini tahrirlash',
  toastDocUpdated: (title) => `«${title}» yangilandi`,
  copyAllBtn: 'Hammasini nusxalash',
  addToCalendarBtn: 'Kalendarga eslatma (.ics)',
  calendarExportSuccess: 'Kalendar eslatmasi (.ics) yuklab olindi',
  scannerAutoDetectBtn: 'Avto burchak',
  scannerAutoDetectedHint: 'Qog‘oz chegaralari aniqlandi — kerak bo‘lsa suring',
  scannerBrightness: 'Yorug‘lik',
  scannerContrast: 'Kontrast',
  scannerCompareOriginal: 'Asl rasm',
  sharePdfBtn: 'PDF ulashish',
  downloadImageBtn: 'Rasmni yuklab olish',
  zoomInAria: 'Kattalashtirish',
  zoomOutAria: 'Kichiklashtirish',
  zoomResetAria: 'Asl o‘lcham',
  scanNextPageBtn: 'Yangi sahifa skanerlash',
  pinflCounter: (len) => `${len}/14 raqam`,
  expiryFilterAll: 'Barchasi',
  expiryFilterExpiring: 'Muddati yaqin',
};

const EN: TranslationDict = {
  appName: 'Hujjatlarim',
  pageTitle: 'Hujjatlarim — Personal & Family Document Vault',
  categoriesLabel: 'Categories',
  managementLabel: 'Manage',
  categories: {
    passports: {
      title: 'Passports',
      shortTitle: 'Passports',
      emptyHint: 'Keep your national ID cards or travel passports safe in this section.',
    },
    birth_certs: {
      title: 'Birth certificates',
      shortTitle: 'Birth certs',
      emptyHint: 'Store birth certificates for yourself or your family members.',
    },
    marriage_certs: {
      title: 'Marriage certificates',
      shortTitle: 'Marriage',
      emptyHint: 'Organize official marriage registration certificates here.',
    },
    diplomas: {
      title: 'Diplomas & certificates',
      shortTitle: 'Diplomas',
      emptyHint: 'Save university diplomas, school transcripts, and skill certificates.',
    },
    property: {
      title: 'Property documents',
      shortTitle: 'Property',
      emptyHint: 'Store home deeds, rental contracts, or vehicle documents.',
    },
    photos: {
      title: 'Photos',
      shortTitle: 'Photos',
      emptyHint: 'Keep ID photos, visa portraits, and important document pictures.',
    },
    other: {
      title: 'Other important documents',
      shortTitle: 'Other',
      emptyHint: 'For insurance policies, permits, and other important records.',
    },
  },
  authSubtitle:
    'A secure cloud vault for your personal and family documents. Sign in on any phone and share files with family using expiring permissions.',
  authFeaturePrivate: 'Every member’s documents are private by default',
  authFeatureFamily: 'Family groups with expiring access permissions',
  authFeatureSync: 'Real-time sync across all your phones',
  signInGoogle: 'Continue with Google',
  signingIn: 'Signing in...',
  signInError: 'Could not sign in with Google. Please try again.',
  signInPopupBlocked: 'The sign-in window was blocked by your browser. Please allow pop-ups and try again.',
  signInNetworkError: 'Please check your internet connection and try again.',
  loading: 'Loading...',
  googleAccount: 'Google account',
  searchPlaceholder: 'Search by document name or note...',
  searchAria: 'Search documents',
  searchResults: 'Search results',
  clearSearch: 'Clear search',
  createNewFamily: 'Create a family',
  newFamilyShort: 'New family',
  inviteCodeBtn: 'Invite code',
  inviteMemberBtn: 'Invite member',
  inviteShort: 'Invite',
  membersShort: 'Members',
  joinShort: 'Join',
  membersCount: (n) => `${n} member${n === 1 ? '' : 's'}`,
  personalVault: 'Personal vault',
  cloudVault: 'Cloud vault',
  familyGroupLabel: (n) => `Family group · ${n} member${n === 1 ? '' : 's'}`,
  documentsHeading: 'Documents',
  memberDocsHeading: (name) => `${name}’s documents`,
  ownDocsSub: 'All your personal and family documents safely synced in the cloud',
  sharedDocsSub: 'Showing all shared family documents in real time',
  docCount: (n) => `${n} file${n === 1 ? '' : 's'}`,
  gridViewAria: 'Grid view',
  listViewAria: 'List view',
  shareCategoryBtn: 'Share folder',
  addDocBtn: 'Add document',
  firstDocBtn: 'Add first document',
  accessHistory: 'Access history',
  historyShort: 'History',
  familyShort: 'Family',
  profileShort: 'Profile',
  youLabel: (name) => `You (${name})`,
  roleAdmin: 'Admin',
  roleMember: 'Member',
  personalModeLabel: 'Personal',
  familyModeLabel: 'Family',
  backToPersonalBtn: 'Back to personal vault',
  shareAllCategoriesBtn: 'Share all folders',
  revokeAllCategoriesBtn: 'Revoke all',
  sharedFoldersStatus: (shared, total) => `${shared}/${total} folders shared`,
  noSharedWarningTitle: 'Your documents are hidden from the group',
  noSharedWarningBody:
    'Turn on one group-wide switch so every member in the family can see your documents in real time.',
  shareNowBtn: 'Turn on',
  toastAllCategoriesGranted: (name) => `All folders shared with ${name}`,
  toastAllCategoriesRevoked: (name) => `Folder access revoked for ${name}`,
  allMembersTab: 'All',
  allMembersDocsHeading: (groupName) => `${groupName} — all documents`,
  allMembersDocsSub: 'Live view of every sharing member’s documents in this group',
  groupShareTitle: 'Share all my documents with group',
  groupShareDesc:
    'When enabled, every current and future member of this group can see all of your documents in real time.',
  groupShareConsentLabel:
    'Share all of my documents with everyone in this group when joining',
  groupShareOnBadge: 'Sharing',
  groupShareOffBadge: 'Private',
  groupShareOnBtn: 'Enable',
  groupShareOffBtn: 'Pause',
  groupShareEnabledToast: 'All your documents are now visible live to group members',
  groupShareDisabledToast: 'Your documents are now hidden from the group',
  groupShareActiveBannerTitle: 'Group-wide sharing is active',
  groupShareActiveBannerBody:
    'Everyone in your family group can already see all of your documents in real time. Manage this in group settings.',
  manageGroupShareBtn: 'Group sharing',
  groupShareOffWarningTitle: 'Your documents are private in this group',
  groupShareOffWarningBody:
    'Turn on the single group-wide switch so other members can see your documents.',
  docInfoHeading: 'File details',
  selectDocHint: 'Select any document to see its details here',
  fieldCategory: 'Category',
  fieldDate: 'Date',
  fieldSize: 'Size',
  cloudStorageHeading: 'Cloud storage',
  storageFooter: (mb) => `Up to ${mb} MB meter · cloud synced`,
  usedLabel: 'used',
  filesStored: (n) => `${n} file${n === 1 ? '' : 's'} stored`,
  openBtn: 'Open',
  shareBtn: 'Share',
  deleteBtn: 'Delete',
  confirmDeleteBtn: 'Tap again',
  viewOnly: 'View only',
  sharedWithCount: (n) => `Shared (${n})`,
  openFullscreenAria: (t) => `Open ${t} in fullscreen`,
  shareAria: (t) => `Share ${t}`,
  deleteAria: (t) => `Delete ${t}`,
  confirmDeleteAria: (t) => `Confirm deleting ${t}`,
  closeFullscreenAria: 'Close fullscreen view',
  imageLoading: 'Loading image...',
  lightboxCloseHint: 'Press Esc or tap outside to close',
  nothingFoundTitle: 'Nothing found',
  nothingFoundBody: (q) => `No documents match “${q}”.`,
  noSharedDocsTitle: 'No shared documents yet',
  noSharedDocsBody: (name) =>
    `${name}’s vault is private. Documents will appear here once they grant you access.`,
  emptyCategoryTitle: 'No documents in this category yet',
  addModalTitle: 'Add new document',
  fieldDocTitle: 'Document title',
  docTitlePlaceholder: 'e.g., ID card front side',
  optionalTag: '(optional)',
  notePlaceholder: 'Expiry date, serial number, or a quick note...',
  fieldNote: 'Note',
  fieldImage: 'Document image',
  pickImageTitle: 'Choose an image or drop it here',
  pickImageSub: 'JPG, PNG, or WebP · auto-compressed to JPEG',
  processingImage: 'Compressing image...',
  replaceImage: 'Replace',
  cancelBtn: 'Cancel',
  saveBtn: 'Save',
  uploadingBtn: 'Uploading...',
  errTitleRequired: 'Please enter a document title.',
  errImageRequired: 'Please select an image (JPG, PNG, or WebP).',
  errSaveFailed: 'Could not save document.',
  errProcessImage: 'Could not process the image.',
  closeModalAria: 'Close dialog',
  createGroupDesc:
    'Once you create a group, you become Admin. Everyone who joins can see each other’s shared documents live in one place.',
  groupNameLabel: 'Family group name',
  groupNamePlaceholder: 'e.g., Karimov Family',
  groupNameRequired: 'Please enter a group name.',
  createGroupSubmit: 'Create group',
  inviteModalTitle: 'Invite family member',
  inviteDesc:
    'Create a one-time invite link and send it to a family member. Once they join, they immediately see every sharing member’s documents live.',
  suggestedNameLabel: 'Name / label (optional)',
  suggestedNamePlaceholder: 'e.g., Mom',
  roleLabel: 'Role',
  roleMemberOption: 'Member (sees all group docs)',
  roleAdminOption: 'Admin (manages group)',
  createInviteBtn: 'Create invite link',
  creatingInviteBtn: 'Creating...',
  inviteCreateFailed: 'Could not create invite link. Please try again.',
  inviteReady: 'Invite ready',
  codeLabel: 'Code',
  copyLinkBtn: 'Copy link',
  copyMessageBtn: 'Copy message',
  shareInviteBtn: 'Send invite now',
  sendBtn: 'Send',
  copiedBtn: 'Copied',
  linkShortBtn: 'Link',
  inviteReadyMessageHint: 'Ready-to-send message:',
  pendingInvitesTitle: (n) => `Pending invites (${n})`,
  defaultMemberLabel: 'Family member',
  revokeInviteAria: 'Revoke invite',
  joinModalTitle: 'Join a family group',
  joinCodeLabel: 'Invite code',
  joinCodePlaceholder: 'e.g., K7M4P9',
  checkingInvite: 'Checking invite...',
  joinPreview: (group, role, by) => `Group: ${group} · Role: ${role} · Invited by: ${by}`,
  displayNameInGroupLabel: 'Your name in the group',
  displayNamePlaceholder: 'e.g., Mom or Alex',
  joinBtn: 'Join group',
  joiningBtn: 'Joining...',
  joinErrCode: 'Please enter an invite code.',
  joinErrName: 'Please enter your name.',
  joinErrFailed: 'Could not accept invite.',
  manageGroupTitle: (name) => `${name} — members`,
  totalMembers: (n) => `${n} total member${n === 1 ? '' : 's'}`,
  groupOwnerAria: 'Group owner',
  youSuffix: '(you)',
  removeMemberBtn: 'Remove',
  leaveGroupBtn: 'Leave group',
  deleteGroupBtn: 'Delete group',
  accountModalTitle: 'Account & profile',
  yourNameLabel: 'Your name',
  phoneOptionalLabel: 'Phone number (optional, private to you)',
  saveProfileBtn: 'Save profile',
  joinWithCodeBtn: 'Join with invite code',
  signOutBtn: 'Sign out',
  languageLabel: 'App language',
  langUz: "O'zbekcha",
  langEn: 'English',
  langRu: 'Русский',
  appLockSectionTitle: 'App lock password (optional)',
  appLockStatusOn: 'Enabled',
  appLockStatusOff: 'Not set',
  appLockOptionalHint:
    'Optionally add an extra password or PIN required when opening your vault. It is stored only as a salted PBKDF2-SHA256 hash.',
  appLockEnableBtn: 'Set password',
  appLockChangeBtn: 'Change password',
  appLockDisableBtn: 'Remove password',
  appLockNowBtn: 'Lock now',
  appLockQuickAria: 'Lock app now',
  appLockCurrentLabel: 'Current password',
  appLockNewLabel: 'New password or PIN (4–64 chars)',
  appLockConfirmLabel: 'Confirm password',
  appLockAutoLockLabel: 'Auto-lock timeout',
  appLockAutoLockOption: (mins) =>
    mins === 0 ? 'On app launch only' : `After ${mins} min idle`,
  appLockSaveBtn: 'Save password',
  appLockSavingBtn: 'Saving...',
  appLockGateTitle: 'Vault locked',
  appLockGateSubtitle: 'Enter your personal app-lock password to view your documents.',
  appLockPasswordLabel: 'Lock password',
  appLockPasswordPlaceholder: 'Password or PIN',
  appLockShowPassword: 'Show password',
  appLockHidePassword: 'Hide password',
  appLockUnlockBtn: 'Unlock',
  appLockChecking: 'Checking...',
  appLockEmptyError: 'Please enter your password.',
  appLockWrongError: 'Incorrect password. Please try again.',
  appLockMinError: 'Password must be at least 4 characters.',
  appLockMismatchError: 'Passwords do not match.',
  appLockCooldownError: (sec) => `Too many wrong attempts. Try again in ${sec}s.`,
  appLockCooldownBtn: (sec) => `Wait ${sec}s...`,
  appLockForgotResetBtn: 'Forgot password? Re-verify with Google to remove',
  appLockForgotFailed: 'Google verification was cancelled or failed.',
  appLockSavedToast: 'App lock password enabled',
  appLockUpdatedToast: 'Auto-lock updated',
  appLockDisabledToast: 'App lock password removed',
  appLockLockedToast: 'Vault locked',
  shareDocTitle: 'Share document',
  shareCatTitle: 'Share folder',
  tabPermissions: 'Permissions',
  tabHistory: (n) => `Access history (${n})`,
  noGroupTitle: 'Create a family group first',
  noGroupBody: 'You need a family group with members to share documents.',
  noMembersTitle: 'No other members yet',
  noMembersBody: 'Send an invite link to your family members.',
  familyMemberLabel: 'Family member',
  durationLabel: 'Duration',
  durationDays: (days) => `${days} day${days === 1 ? '' : 's'}`,
  durationUnlimited: 'Unlimited',
  grantBtn: 'Grant access',
  activeGrantsTitle: (n) => `Active permissions (${n})`,
  noActiveGrants: 'No permissions granted yet. Others cannot see this.',
  revokeBtn: 'Revoke',
  noViewsTitle: 'No views yet',
  noViewsBody: 'When family members open this document, their name and date will appear here.',
  historyEmptyTitle: 'Access history is empty',
  historyEmptyBody: 'When family members view your documents, it will be logged here.',
  historyViewedDoc: (title) => `Viewed “${title}”`,
  installAppBtn: 'Install app',
  installShortBtn: 'Install',
  installIosBtn: 'Install on iPhone',
  iosGuideTitle: 'Add to Home Screen',
  iosStep1Prefix: 'Tap the ',
  iosStep1Bold: 'Share',
  iosStep1Suffix: ' button in the Safari toolbar.',
  iosStep2Prefix: 'Select ',
  iosStep2Bold: 'Add to Home Screen',
  iosStep2Suffix: ' and confirm.',
  gotItBtn: 'Got it',
  installPromptTitle: 'Install Hujjatlarim app',
  installPromptBody:
    'Add it to your home screen as a real app — launches instantly and works offline.',
  installPromptBtn: 'Download',
  installLaterBtn: 'Later',
  androidGuideTitle: 'Install on Android',
  androidStep1Prefix: 'Tap the ',
  androidStep1Bold: '⋮ (Menu)',
  androidStep1Suffix: ' icon in the top-right corner.',
  androidStep2Prefix: 'Select ',
  androidStep2Bold: 'Install app',
  androidStep2Suffix: ' or “Add to Home screen”.',
  inAppGuideTitle: 'Open in browser',
  inAppStep1:
    'This page is open inside an in-app browser (like Telegram/Instagram). Tap the corner menu (⋮ or …) and choose “Open in Chrome / Safari”.',
  inAppStep2:
    'Then tap “Install app” or “Add to Home Screen” to save it as an app on your phone.',
  desktopGuideTitle: 'Install on desktop',
  desktopStep1: 'Click the install icon on the right side of your browser address bar.',
  desktopStep2: 'Confirm to add Hujjatlarim as a standalone app.',
  offlineBanner: 'Offline mode — data is stored on this device',
  quotaExceededTitle: 'Daily limit reached',
  unexpectedErrorTitle: 'Something went wrong',
  quotaExceededBody:
    'The free daily cloud database limit has been reached. It resets tomorrow at midnight Pacific time.',
  unexpectedErrorBody:
    'There was a problem loading your data. Please reload the page and try again.',
  reloadBtn: 'Reload page',
  toastSignedOut: 'Signed out',
  toastSavedCloud: (title) => `“${title}” saved to cloud`,
  toastDeleted: (title) => `“${title}” deleted`,
  toastGroupCreated: (name) => `“${name}” group created`,
  toastInviteCreated: 'Invite link created',
  toastInviteRevoked: 'Invite revoked',
  toastJoinedGroup: (name) => `Joined “${name}”`,
  toastRoleUpdated: 'Member role updated',
  toastMemberRemoved: (name) => `${name} removed from group`,
  toastLeftGroup: (name) => `Left “${name}”`,
  toastGroupDeleted: (name) => `“${name}” deleted`,
  toastPermissionGranted: (name) => `Access granted to ${name}`,
  toastPermissionRevoked: 'Permission revoked',
  toastProfileUpdated: 'Profile updated',
  dismissAlertAria: 'Dismiss alert',
  quotaDailyError: 'Daily cloud database limit reached. Please try again tomorrow.',
  quotaTomorrowError: 'Daily cloud database limit reached. It resets tomorrow.',
  months: [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ],
  expiredLabel: 'Expired',
  unlimitedLabel: 'Unlimited',
  expiresToday: 'Expires today',
  expiresInDays: (days) => `${days} day${days === 1 ? '' : 's'} left`,
  photoStudioBtn: 'Photo studio',
  photoStudioTitle: 'ID Photo Studio',
  studioTabSize: 'Size',
  studioTabBg: 'Background',
  studioTabOutfit: 'Outfit',
  studioTabColor: 'Color',
  studioTabSave: 'Save',
  studioUploadTitle: 'Upload your portrait photo',
  studioUploadSub: 'Automatically removes any background, aligns your face, and fits outfits on-device',
  studioChangePhoto: 'Change photo',
  studioReset: 'Reset',
  studioRotate: 'Rotate',
  studioGuideToggle: 'Face guide',
  studioMovePhoto: 'Move photo',
  studioMoveOutfit: 'Move outfit',
  studioZoom: 'Zoom',
  studioBrightness: 'Brightness',
  studioContrast: 'Contrast',
  studioAutoEnhance: 'Auto enhance',
  studioBgOriginal: 'Original',
  studioBgWhite: 'White',
  studioBgLightBlue: 'Light blue',
  studioBgPassportBlue: 'Passport blue',
  studioBgGray: 'Light gray',
  studioBgCream: 'Warm cream',
  studioBgRed: 'Passport red',
  studioBgStudioGray: 'Studio silver',
  studioBgCustom: 'Custom color',
  studioBgSoftLight: 'Soft studio backdrop light',
  studioBgHint: 'Background is removed free on your device. Use the brush to refine edges.',
  studioBgSensitivity: 'Background sensitivity',
  studioOutfitNone: 'Original',
  studioOutfitMen: 'Men',
  studioOutfitWomen: 'Women',
  studioOutfitScale: 'Outfit size',
  studioOutfitY: 'Up / down',
  studioOutfitX: 'Left / right',
  studioOutfitHint: 'Drag on the preview or use sliders to fit the collar under your chin.',
  studioStyleFormal: 'Formal',
  studioStyleCasual: 'Casual',
  studioOutfitNames: {
    men_navy: 'Navy classic suit',
    men_gray: 'Charcoal suit',
    men_midnight_tie: 'Midnight tie suit',
    men_black_suit: 'Black tailored suit',
    men_slate: 'Slate smart blazer',
    men_polo_navy: 'Navy knit polo',
    men_oxford_sky: 'Sky Oxford shirt',
    men_sweater_charcoal: 'Charcoal crewneck',
    women_royal_navy: 'Royal navy blazer',
    women_emerald_blazer: 'Emerald blazer',
    women_burgundy: 'Burgundy blazer',
    women_charcoal_suit: 'Charcoal business suit',
    women_beige: 'Camel smart blazer',
    women_knit_cream: 'Cream ribbed knit',
    women_denim_jacket: 'Classic denim jacket',
    women_olive_cardigan: 'Olive cardigan',
  },
  studioDefaultTitle: (label) => `${label} ID photo`,
  studioSaveToVault: 'Save to Photos',
  studioNextSave: 'Save / Download',
  studioDownloadJpg: 'Download JPG',
  studioDownloadSheet: '10×15 print sheet (6×)',
  studioSheetHint: 'Arranges your copies on a single 10×15 cm print sheet.',
  studioNeedPhoto: 'Please upload a photo first.',
  studioDragHint: 'Drag with your finger or mouse to frame your photo',
  studioAnalyzing: 'Auto-framing face and background…',
  studioAutoFit: 'Auto-fit',
  studioAutoReady: 'Face detected — framing and outfit fitted automatically',
  studioTilt: 'Straighten tilt',
  studioBgEdge: 'Edge tightness',
  studioBgSoftness: 'Edge softness',
  studioBrushMove: 'Move',
  studioBrushErase: 'Erase',
  studioBrushRestore: 'Restore',
  studioBrushSize: 'Brush size',
  studioBrushUndo: 'Undo',
  studioBrushClear: 'Clear brush',
  studioBrushHint: 'Paint over the photo to erase leftover spots or restore cut-out hair and edges.',
  studioCompareOriginal: 'Original',
  studioAutoMatchLight: 'Match outfit lighting',
  studioFaceNotFound: 'No face detected — you can frame the photo and outfit manually.',
  studioFlip: 'Flip',
  studioLookOriginal: 'Original',
  studioLookStudio: 'Studio',
  studioLookBright: 'Bright',
  studioLookCrisp: 'Crisp',
  studioLookBw: 'B&W',
  studioAutoWB: 'Auto white balance',
  studioWarmth: 'Warmth',
  studioSaturation: 'Vibrance',
  studioSkinSmooth: 'Skin smooth',
  studioClarity: 'Clarity',
  studioVignette: 'Studio vignette',
  studioColorPresetsLabel: 'Color looks',
  studioJpgQuality: 'JPG quality',
  studioEstimatedSize: 'Estimated size',
  studioSheetGuides: 'Cutting guides',
  studioSheetCountLabel: 'Copies on 10×15 sheet',
  studioDownloadPng: 'Download PNG (lossless)',
  studioCheckFrameOk: 'Face centered',
  studioCheckTilt: 'Slight head tilt',
  studioCheckNoFace: 'Adjust manually',
  studioCheckLightOk: 'Lighting good',
  studioCheckLightDark: 'Slightly dark',
  studioCheckLightBright: 'Slightly bright',
  studioCheckBgClean: 'Backdrop clean',
  studioCheckBgOrig: 'Original backdrop',
  studioPresetDesc: {
    p3x4: 'Standard ID & applications',
    passport: 'Passport & visa (35×45 mm)',
    p2x2: 'US Visa (2×2 in)',
    pdv: 'Green Card / DV Lottery (600×600 px)',
    p4x6: 'Large ID print',
    p9x16: 'Vertical / mobile format',
    p1x1: 'Square profile & badge',
  },
  studioCameraBtn: 'Camera',
  studioCameraTitle: 'Live portrait camera',
  studioCameraHint: 'Align your face inside the oval guide',
  studioCameraCapture: 'Take photo',
  studioCameraSwitch: 'Switch camera',
  studioCameraTimer: '3s countdown timer',
  studioCameraError: 'Camera permission was denied or no camera was found. You can upload a photo instead.',
  studioBgTransparent: 'Transparent',
  studioBgEdgeShift: 'Edge shift',
  studioShadowsLift: 'Lift shadows',
  studioAutoStudioBtn: 'Auto studio fix',
  studioTargetSizeLabel: 'Portal file limit',
  studioTargetSizeAuto: 'Auto',
  studioSheetFormatLabel: 'Print sheet format',
  studioDownloadPdfSheet: 'PDF sheet (1:1)',
  studioShareBtn: 'Share',
  studioCheckHeadClose: 'Head too close',
  studioCheckHeadFar: 'Head too far',
  studioCheckLowRes: 'Low resolution',
  studioCheckSharpOk: 'Sharp quality',
  studioSheetPreviewLabel: 'Print preview',
  expiryFieldLabel: 'Expiry date',
  expiryAlertsTitle: 'Expiring documents',
  expiryAlertsSummary: (expired, soon) => {
    const parts: string[] = [];
    if (expired > 0) parts.push(`${expired} expired`);
    if (soon > 0) parts.push(`${soon} expiring soon`);
    return parts.join(' · ');
  },
  expiryExpiredBadge: 'Expired',
  expiryDaysLeftBadge: (days) => (days === 0 ? 'Expires today' : `${days}d left`),
  expiryExpiredDaysAgo: (days) => `Expired ${days}d ago`,
  expiryShowAllBtn: (count) => `Show all (${count})`,
  expiryCollapseBtn: 'Collapse',
  expiryOpenDocAria: (title) => `Open ${title}`,

  detailsSectionToggle: 'Extra details (number, PINFL, expiry)',
  fieldDocNumber: 'Series / Number',
  docNumberPlaceholder: 'e.g. AA 1234567',
  fieldPinfl: 'Personal ID (PINFL)',
  pinflPlaceholder: '14 digits',
  fieldIssuedDate: 'Issued date',
  copyFieldAria: (label) => `Copy ${label}`,
  fieldCopied: 'Copied',
  quickCopyHeading: 'Quick copy',

  pagesLabel: 'Pages',
  pageCounter: (current, total) => `${current} / ${total}`,
  pagesCountBadge: (count) => `${count} pages`,
  addPageBtn: 'Add page',
  addPageLimitHint: (max) => `Up to ${max} pages`,
  removePageAria: (n) => `Remove page ${n}`,
  movePageLeftAria: 'Move earlier',
  movePageRightAria: 'Move later',
  exportPdfBtn: 'Export PDF',
  exportingPdfBtn: 'Building PDF…',
  pdfExportSuccess: 'PDF downloaded',
  pdfExportError: 'Could not generate PDF.',
  pageLoadingText: 'Loading page…',
  prevPageAria: 'Previous page',
  nextPageAria: 'Next page',

  scanDocBtn: 'Scan',
  scannerTitle: 'Document scanner',
  scannerSubtitle: 'Straighten corners & apply crisp B&W filter (free, offline)',
  scannerTakePhotoBtn: 'Take photo',
  scannerPickGalleryBtn: 'Choose from gallery',
  scannerStepCrop: '1. Corners',
  scannerStepFilter: '2. Filter',
  scannerApplyCropBtn: 'Straighten',
  scannerBackToCropBtn: 'Adjust corners',
  scannerRotateBtn: 'Rotate',
  scannerResetCornersBtn: 'Reset',
  scannerDragCornersHint: 'Drag the 4 corner handles to align with document edges',
  scannerFilterOriginal: 'Original',
  scannerFilterEnhanced: 'Enhanced',
  scannerFilterBw: 'Crisp B&W',
  scannerFilterGray: 'Grayscale',
  scannerSaveScanBtn: 'Use scan',
  scannerAddAsPageBtn: 'Add as page',
  scannerProcessing: 'Processing…',
  scannerErrLoad: 'Could not open this image. Try another photo.',

  editDocBtn: 'Edit',
  editModalTitle: 'Edit document details',
  toastDocUpdated: (title) => `“${title}” updated`,
  copyAllBtn: 'Copy all',
  addToCalendarBtn: 'Calendar reminder (.ics)',
  calendarExportSuccess: 'Calendar reminder (.ics) downloaded',
  scannerAutoDetectBtn: 'Auto detect',
  scannerAutoDetectedHint: 'Edges detected — drag any corner to fine-tune',
  scannerBrightness: 'Brightness',
  scannerContrast: 'Contrast',
  scannerCompareOriginal: 'Compare original',
  sharePdfBtn: 'Share PDF',
  downloadImageBtn: 'Download image',
  zoomInAria: 'Zoom in',
  zoomOutAria: 'Zoom out',
  zoomResetAria: 'Reset zoom',
  scanNextPageBtn: 'Scan new page',
  pinflCounter: (len) => `${len}/14 digits`,
  expiryFilterAll: 'All',
  expiryFilterExpiring: 'Expiring soon',
};

const RU: TranslationDict = {
  appName: 'Hujjatlarim',
  pageTitle: 'Hujjatlarim — Личное и семейное хранилище документов',
  categoriesLabel: 'Разделы',
  managementLabel: 'Управление',
  categories: {
    passports: {
      title: 'Паспорта',
      shortTitle: 'Паспорта',
      emptyHint: 'Храните фото внутреннего или заграничного паспорта в этом разделе.',
    },
    birth_certs: {
      title: 'Свидетельства о рождении',
      shortTitle: 'Рождение',
      emptyHint: 'Добавьте свидетельства о рождении ваши и членов семьи.',
    },
    marriage_certs: {
      title: 'Свидетельства о браке',
      shortTitle: 'Брак',
      emptyHint: 'Упорядочьте свидетельства о заключении брака.',
    },
    diplomas: {
      title: 'Дипломы и сертификаты',
      shortTitle: 'Дипломы',
      emptyHint: 'Сохраняйте дипломы, аттестаты и профессиональные сертификаты.',
    },
    property: {
      title: 'Недвижимость и авто',
      shortTitle: 'Имущество',
      emptyHint: 'Кадастровые документы, договоры и техпаспорта автомобилей.',
    },
    photos: {
      title: 'Фотографии',
      shortTitle: 'Фото',
      emptyHint: 'Фото 3×4, на визу и другие важные снимки для документов.',
    },
    other: {
      title: 'Другие документы',
      shortTitle: 'Другое',
      emptyHint: 'Удостоверения, страховые полисы и прочие важные бумаги.',
    },
  },
  authSubtitle:
    'Безопасное облачное хранилище личных и семейных документов. Входите с любого телефона и делитесь с близкими с ограничением по времени.',
  authFeaturePrivate: 'Все документы закрыты по умолчанию',
  authFeatureFamily: 'Семейная группа и временный доступ',
  authFeatureSync: 'Мгновенная синхронизация между устройствами',
  signInGoogle: 'Войти через Google',
  signingIn: 'Входим...',
  signInError: 'Не удалось войти через Google. Попробуйте ещё раз.',
  signInPopupBlocked:
    'Окно входа заблокировано браузером. Разрешите всплывающие окна и повторите попытку.',
  signInNetworkError: 'Проверьте подключение к интернету и попробуйте снова.',
  loading: 'Загрузка...',
  googleAccount: 'Аккаунт Google',
  searchPlaceholder: 'Поиск по названию или заметке...',
  searchAria: 'Поиск по документам',
  searchResults: 'Результаты поиска',
  clearSearch: 'Сбросить поиск',
  createNewFamily: 'Создать семью',
  newFamilyShort: 'Новая семья',
  inviteCodeBtn: 'Код приглашения',
  inviteMemberBtn: 'Пригласить',
  inviteShort: 'Пригласить',
  membersShort: 'Участники',
  joinShort: 'Войти',
  membersCount: (n) => `${n} чел.`,
  personalVault: 'Личное хранилище',
  cloudVault: 'Облачное хранилище',
  familyGroupLabel: (n) => `Семья · ${n} чел.`,
  documentsHeading: 'Документы',
  memberDocsHeading: (name) => `${name} — документы`,
  ownDocsSub: 'Все ваши личные и семейные документы синхронизированы в облаке',
  sharedDocsSub: 'Открытые документы членов семьи отображаются в реальном времени',
  docCount: (n) => `${n} док.`,
  gridViewAria: 'Сетка',
  listViewAria: 'Список',
  shareCategoryBtn: 'Доступ к разделу',
  addDocBtn: 'Добавить',
  firstDocBtn: 'Добавить первый документ',
  accessHistory: 'История просмотров',
  historyShort: 'История',
  familyShort: 'Семья',
  profileShort: 'Профиль',
  youLabel: (name) => `Вы (${name})`,
  roleAdmin: 'Админ',
  roleMember: 'Участник',
  personalModeLabel: 'Личный',
  familyModeLabel: 'Семья',
  backToPersonalBtn: 'Вернуться в личный аккаунт',
  shareAllCategoriesBtn: 'Открыть все разделы',
  revokeAllCategoriesBtn: 'Закрыть все',
  sharedFoldersStatus: (shared, total) => `${shared}/${total} разделов открыто`,
  noSharedWarningTitle: 'Ваши документы скрыты от группы',
  noSharedWarningBody:
    'Включите один общий переключатель, чтобы все участники семьи видели ваши документы в реальном времени.',
  shareNowBtn: 'Включить',
  toastAllCategoriesGranted: (name) => `Все разделы открыты для ${name}`,
  toastAllCategoriesRevoked: (name) => `Доступ к разделам закрыт для ${name}`,
  allMembersTab: 'Все',
  allMembersDocsHeading: (groupName) => `${groupName} — все документы`,
  allMembersDocsSub: 'Все открытые документы участников группы в реальном времени',
  groupShareTitle: 'Показывать все мои документы группе',
  groupShareDesc:
    'Если включено, все текущие и новые участники группы видят все ваши документы в реальном времени.',
  groupShareConsentLabel:
    'При вступлении показывать все мои документы всем участникам группы',
  groupShareOnBadge: 'Открыто всем',
  groupShareOffBadge: 'Личное',
  groupShareOnBtn: 'Включить',
  groupShareOffBtn: 'Скрыть',
  groupShareEnabledToast: 'Теперь все ваши документы видны группе в реальном времени',
  groupShareDisabledToast: 'Ваши документы скрыты от группы',
  groupShareActiveBannerTitle: 'Общий доступ для группы включён',
  groupShareActiveBannerBody:
    'Все участники группы уже видят ваши документы в реальном времени. Управлять можно в настройках группы.',
  manageGroupShareBtn: 'Доступ группы',
  groupShareOffWarningTitle: 'Ваши документы скрыты в группе',
  groupShareOffWarningBody:
    'Включите единый доступ для группы, чтобы другие участники могли видеть ваши документы.',
  docInfoHeading: 'О документе',
  selectDocHint: 'Выберите документ, чтобы увидеть подробности здесь',
  fieldCategory: 'Раздел',
  fieldDate: 'Дата',
  fieldSize: 'Размер',
  cloudStorageHeading: 'Облачное хранилище',
  storageFooter: (mb) => `До ${mb} МБ · синхронизировано в облаке`,
  usedLabel: 'занято',
  filesStored: (n) => `Сохранено файлов: ${n}`,
  openBtn: 'Открыть',
  shareBtn: 'Доступ',
  deleteBtn: 'Удалить',
  confirmDeleteBtn: 'Нажмите ещё раз',
  viewOnly: 'Только просмотр',
  sharedWithCount: (n) => `Открыто: ${n}`,
  openFullscreenAria: (t) => `Открыть «${t}» на весь экран`,
  shareAria: (t) => `Настроить доступ к «${t}»`,
  deleteAria: (t) => `Удалить «${t}»`,
  confirmDeleteAria: (t) => `Подтвердить удаление «${t}»`,
  closeFullscreenAria: 'Закрыть просмотр',
  imageLoading: 'Загрузка изображения...',
  lightboxCloseHint: 'Нажмите Esc или кликните вне изображения, чтобы закрыть',
  nothingFoundTitle: 'Ничего не найдено',
  nothingFoundBody: (q) => `По запросу «${q}» документов не найдено.`,
  noSharedDocsTitle: 'Нет доступных документов',
  noSharedDocsBody: (name) =>
    `Документы пользователя ${name} скрыты. Они появятся здесь после предоставления доступа.`,
  emptyCategoryTitle: 'В этом разделе пока пусто',
  addModalTitle: 'Новый документ',
  fieldDocTitle: 'Название документа',
  docTitlePlaceholder: 'Например: ID-карта (лицевая сторона)',
  optionalTag: '(необязательно)',
  notePlaceholder: 'Короткая заметка или напоминание...',
  fieldNote: 'Заметка',
  fieldImage: 'Фото / страницы документа',
  pickImageTitle: 'Выберите фото или перетащите сюда',
  pickImageSub: 'JPG, PNG или WebP · автоматическое сжатие в JPEG',
  processingImage: 'Обработка фото...',
  replaceImage: 'Заменить',
  cancelBtn: 'Отмена',
  saveBtn: 'Сохранить',
  uploadingBtn: 'Сохранение...',
  errTitleRequired: 'Введите название документа.',
  errImageRequired: 'Выберите хотя бы одно фото документа.',
  errSaveFailed: 'Не удалось сохранить документ.',
  errProcessImage: 'Ошибка при обработке изображения.',
  closeModalAria: 'Закрыть окно',
  createGroupDesc:
    'После создания группы вы станете Админом. Все участники смогут видеть открытые документы друг друга в реальном времени.',
  groupNameLabel: 'Название семейной группы',
  groupNamePlaceholder: 'Например: Семья Каримовых',
  groupNameRequired: 'Введите название семейной группы.',
  createGroupSubmit: 'Создать группу',
  inviteModalTitle: 'Пригласить участника',
  inviteDesc:
    'Создайте одноразовую ссылку и отправьте близкому. После входа он сразу увидит открытые документы всех участников группы.',
  suggestedNameLabel: 'Имя / обращение (необязательно)',
  suggestedNamePlaceholder: 'Например: Мама',
  roleLabel: 'Роль',
  roleMemberOption: 'Участник (видит все документы группы)',
  roleAdminOption: 'Админ (полное управление)',
  createInviteBtn: 'Создать приглашение',
  creatingInviteBtn: 'Создание...',
  inviteCreateFailed: 'Не удалось создать приглашение. Попробуйте снова.',
  inviteReady: 'Приглашение готово',
  codeLabel: 'Код',
  copyLinkBtn: 'Скопировать ссылку',
  copyMessageBtn: 'Скопировать сообщение',
  shareInviteBtn: 'Отправить приглашение',
  sendBtn: 'Отправить',
  copiedBtn: 'Скопировано',
  linkShortBtn: 'Ссылка',
  inviteReadyMessageHint: 'Готовое сообщение (отправьте в любой мессенджер):',
  pendingInvitesTitle: (n) => `Ожидающие приглашения (${n})`,
  defaultMemberLabel: 'Член семьи',
  revokeInviteAria: 'Отозвать приглашение',
  joinModalTitle: 'Вступить в семью',
  joinCodeLabel: 'Код приглашения',
  joinCodePlaceholder: 'Например: K7M4P9',
  checkingInvite: 'Проверка приглашения...',
  joinPreview: (group, role, by) => `Группа: ${group} · Роль: ${role} · Пригласил: ${by}`,
  displayNameInGroupLabel: 'Ваше имя в группе',
  displayNamePlaceholder: 'Например: Мама или Дилноза',
  joinBtn: 'Вступить',
  joiningBtn: 'Входим...',
  joinErrCode: 'Введите код приглашения.',
  joinErrName: 'Введите ваше имя.',
  joinErrFailed: 'Не удалось принять приглашение.',
  manageGroupTitle: (name) => `${name} — участники`,
  totalMembers: (n) => `Всего участников: ${n}`,
  groupOwnerAria: 'Владелец группы',
  youSuffix: '(вы)',
  removeMemberBtn: 'Удалить',
  leaveGroupBtn: 'Выйти из группы',
  deleteGroupBtn: 'Удалить группу',
  accountModalTitle: 'Аккаунт и профиль',
  yourNameLabel: 'Ваше имя',
  phoneOptionalLabel: 'Телефон (необязательно, видите только вы)',
  saveProfileBtn: 'Сохранить профиль',
  joinWithCodeBtn: 'Вступить по коду',
  signOutBtn: 'Выйти из аккаунта',
  languageLabel: 'Язык приложения',
  langUz: "O'zbekcha",
  langEn: 'English',
  langRu: 'Русский',
  appLockSectionTitle: 'Пароль на вход (необязательно)',
  appLockStatusOn: 'Включён',
  appLockStatusOff: 'Не задан',
  appLockOptionalHint:
    'При желании добавьте дополнительный пароль или PIN-код при открытии. Хранится только как защищённый хэш PBKDF2-SHA256.',
  appLockEnableBtn: 'Задать пароль',
  appLockChangeBtn: 'Изменить пароль',
  appLockDisableBtn: 'Убрать пароль',
  appLockNowBtn: 'Заблокировать',
  appLockQuickAria: 'Заблокировать сейчас',
  appLockCurrentLabel: 'Текущий пароль',
  appLockNewLabel: 'Новый пароль или PIN (4–64 символа)',
  appLockConfirmLabel: 'Подтвердите пароль',
  appLockAutoLockLabel: 'Автоблокировка',
  appLockAutoLockOption: (mins) =>
    mins === 0 ? 'Только при запуске' : `Через ${mins} мин бездействия`,
  appLockSaveBtn: 'Сохранить пароль',
  appLockSavingBtn: 'Сохранение...',
  appLockGateTitle: 'Хранилище заблокировано',
  appLockGateSubtitle: 'Введите личный пароль, чтобы открыть документы.',
  appLockPasswordLabel: 'Пароль',
  appLockPasswordPlaceholder: 'Пароль или PIN-код',
  appLockShowPassword: 'Показать пароль',
  appLockHidePassword: 'Скрыть пароль',
  appLockUnlockBtn: 'Открыть',
  appLockChecking: 'Проверка...',
  appLockEmptyError: 'Введите пароль.',
  appLockWrongError: 'Неверный пароль. Попробуйте ещё раз.',
  appLockMinError: 'Пароль должен содержать минимум 4 символа.',
  appLockMismatchError: 'Пароли не совпадают.',
  appLockCooldownError: (sec) => `Слишком много попыток. Повторите через ${sec} сек.`,
  appLockCooldownBtn: (sec) => `Подождите ${sec} с...`,
  appLockForgotResetBtn: 'Забыли пароль? Сбросить через Google',
  appLockForgotFailed: 'Проверка Google отменена или не удалась.',
  appLockSavedToast: 'Пароль на вход установлен',
  appLockUpdatedToast: 'Настройки автоблокировки обновлены',
  appLockDisabledToast: 'Пароль на вход отключён',
  appLockLockedToast: 'Приложение заблокировано',
  shareDocTitle: 'Доступ к документу',
  shareCatTitle: 'Доступ к разделу',
  tabPermissions: 'Доступы',
  tabHistory: (n) => `История (${n})`,
  noGroupTitle: 'Сначала создайте семью',
  noGroupBody: 'Чтобы делиться документами, создайте семейную группу и пригласите близких.',
  noMembersTitle: 'В группе пока нет других участников',
  noMembersBody: 'Отправьте ссылку-приглашение членам семьи.',
  familyMemberLabel: 'Член семьи',
  durationLabel: 'Срок доступа',
  durationDays: (days) => `${days} дн.`,
  durationUnlimited: 'Бессрочно',
  grantBtn: 'Выдать доступ',
  activeGrantsTitle: (n) => `Активные доступы (${n})`,
  noActiveGrants: 'Пока никому не выдан доступ. Остальные не видят этот элемент.',
  revokeBtn: 'Отозвать',
  noViewsTitle: 'Просмотров пока нет',
  noViewsBody: 'Когда близкие откроют документ, имя и дата появятся здесь.',
  historyEmptyTitle: 'История просмотров пуста',
  historyEmptyBody: 'Здесь отображается, когда члены семьи смотрят ваши документы.',
  historyViewedDoc: (title) => `Просмотрел(а) «${title}»`,
  installAppBtn: 'Установить приложение',
  installShortBtn: 'Установить',
  installIosBtn: 'Установить на iPhone',
  iosGuideTitle: 'Добавить на экран «Домой»',
  iosStep1Prefix: 'Нажмите кнопку ',
  iosStep1Bold: 'Поделиться',
  iosStep1Suffix: ' в нижней панели Safari.',
  iosStep2Prefix: 'Выберите ',
  iosStep2Bold: 'На экран «Домой»',
  iosStep2Suffix: ' и подтвердите.',
  gotItBtn: 'Понятно',
  installPromptTitle: 'Установите Hujjatlarim',
  installPromptBody:
    'Добавьте на экран телефона как приложение — запускается мгновенно и работает офлайн.',
  installPromptBtn: 'Скачать',
  installLaterBtn: 'Позже',
  androidGuideTitle: 'Установка на Android',
  androidStep1Prefix: 'Нажмите ',
  androidStep1Bold: '⋮ (Меню)',
  androidStep1Suffix: ' в правом верхнем углу.',
  androidStep2Prefix: 'Выберите ',
  androidStep2Bold: 'Установить приложение',
  androidStep2Suffix: ' или «Добавить на главный экран».',
  inAppGuideTitle: 'Откройте в браузере',
  inAppStep1:
    'Страница открыта внутри Telegram/Instagram. Нажмите меню (⋮ или …) и выберите «Открыть в Chrome / Safari».',
  inAppStep2:
    'Затем нажмите «Установить приложение» или «На экран Домой», чтобы сохранить как приложение.',
  desktopGuideTitle: 'Установка на компьютер',
  desktopStep1: 'Нажмите значок установки справа в адресной строке браузера.',
  desktopStep2: 'Подтвердите, чтобы добавить Hujjatlarim как отдельное приложение.',
  offlineBanner: 'Офлайн-режим — данные хранятся на устройстве',
  quotaExceededTitle: 'Дневной лимит исчерпан',
  unexpectedErrorTitle: 'Произошла ошибка',
  quotaExceededBody:
    'Бесплатный дневной лимит облачной базы исчерпан. Он обновится завтра в полночь по тихоокеанскому времени.',
  unexpectedErrorBody: 'Не удалось загрузить данные. Обновите страницу и попробуйте снова.',
  reloadBtn: 'Обновить страницу',
  toastSignedOut: 'Вы вышли из аккаунта',
  toastSavedCloud: (title) => `«${title}» сохранён в облаке`,
  toastDeleted: (title) => `«${title}» удалён`,
  toastGroupCreated: (name) => `Группа «${name}» создана`,
  toastInviteCreated: 'Приглашение создано',
  toastInviteRevoked: 'Приглашение отозвано',
  toastJoinedGroup: (name) => `Вы вступили в «${name}»`,
  toastRoleUpdated: 'Роль участника обновлена',
  toastMemberRemoved: (name) => `${name} удалён(а) из группы`,
  toastLeftGroup: (name) => `Вы вышли из «${name}»`,
  toastGroupDeleted: (name) => `«${name}» удалена`,
  toastPermissionGranted: (name) => `Доступ открыт для ${name}`,
  toastPermissionRevoked: 'Доступ отозван',
  toastProfileUpdated: 'Профиль обновлён',
  dismissAlertAria: 'Закрыть уведомление',
  quotaDailyError: 'Дневной лимит облачной базы исчерпан. Повторите завтра.',
  quotaTomorrowError: 'Дневной лимит облачной базы исчерпан. Обновится завтра.',
  months: [
    'янв',
    'фев',
    'мар',
    'апр',
    'мая',
    'июн',
    'июл',
    'авг',
    'сен',
    'окт',
    'ноя',
    'дек',
  ],
  expiredLabel: 'Истёк',
  unlimitedLabel: 'Бессрочно',
  expiresToday: 'Истекает сегодня',
  expiresInDays: (days) => `Осталось ${days} дн.`,
  photoStudioBtn: 'Фотостудия',
  photoStudioTitle: 'Студия фото на документы',
  studioTabSize: 'Размер',
  studioTabBg: 'Фон',
  studioTabOutfit: 'Одежда',
  studioTabColor: 'Цвет',
  studioTabSave: 'Сохранить',
  studioUploadTitle: 'Загрузите портретное фото',
  studioUploadSub: 'Удалит фон, выровняет лицо и подберёт костюм прямо на устройстве',
  studioChangePhoto: 'Другое фото',
  studioReset: 'Сброс',
  studioRotate: 'Повернуть',
  studioGuideToggle: 'Контур лица',
  studioMovePhoto: 'Двигать фото',
  studioMoveOutfit: 'Двигать одежду',
  studioZoom: 'Масштаб',
  studioBrightness: 'Яркость',
  studioContrast: 'Контраст',
  studioAutoEnhance: 'Автоулучшение',
  studioBgOriginal: 'Исходный',
  studioBgWhite: 'Белый',
  studioBgLightBlue: 'Голубой',
  studioBgPassportBlue: 'Паспортный синий',
  studioBgGray: 'Светло-серый',
  studioBgCream: 'Кремовый',
  studioBgRed: 'Классический красный',
  studioBgStudioGray: 'Студийный серый',
  studioBgCustom: 'Свой цвет',
  studioBgSoftLight: 'Мягкий студийный свет',
  studioBgHint: 'Фон удаляется бесплатно на устройстве. Уточните края кистью.',
  studioBgSensitivity: 'Чувствительность фона',
  studioOutfitNone: 'Без костюма',
  studioOutfitMen: 'Мужские',
  studioOutfitWomen: 'Женские',
  studioOutfitScale: 'Размер одежды',
  studioOutfitY: 'Вверх / вниз',
  studioOutfitX: 'Влево / вправо',
  studioOutfitHint: 'Перетащите по фото или используйте ползунки, чтобы совместить воротник.',
  studioStyleFormal: 'Деловой',
  studioStyleCasual: 'Повседневный',
  studioOutfitNames: {
    men_navy: 'Тёмно-синий костюм',
    men_gray: 'Серый костюм',
    men_midnight_tie: 'Костюм с бордовым галстуком',
    men_black_suit: 'Чёрный классический костюм',
    men_slate: 'Серо-синий пиджак',
    men_polo_navy: 'Тёмно-синее поло',
    men_oxford_sky: 'Голубая рубашка Оксфорд',
    men_sweater_charcoal: 'Графитовый свитер',
    women_royal_navy: 'Тёмно-синий блейзер',
    women_emerald_blazer: 'Изумрудный блейзер',
    women_burgundy: 'Бордовый пиджак',
    women_charcoal_suit: 'Графитовый деловой костюм',
    women_beige: 'Бежевый блейзер',
    women_knit_cream: 'Кремовый свитер',
    women_denim_jacket: 'Джинсовая куртка',
    women_olive_cardigan: 'Оливковый кардиган',
  },
  studioDefaultTitle: (label) => `Фото ${label}`,
  studioSaveToVault: 'Сохранить в Фото',
  studioNextSave: 'Сохранить / Скачать',
  studioDownloadJpg: 'Скачать JPG',
  studioDownloadSheet: 'Лист 10×15 (6×)',
  studioSheetHint: 'Размещает копии на одном листе 10×15 см для печати.',
  studioNeedPhoto: 'Сначала загрузите фото.',
  studioDragHint: 'Передвигайте фото пальцем или мышкой',
  studioAnalyzing: 'Автовыравнивание лица и фона…',
  studioAutoFit: 'Автоподгон',
  studioAutoReady: 'Лицо найдено — размер и одежда настроены автоматически',
  studioTilt: 'Выровнять наклон',
  studioBgEdge: 'Точность края',
  studioBgSoftness: 'Мягкость края',
  studioBrushMove: 'Двигать',
  studioBrushErase: 'Ластик',
  studioBrushRestore: 'Вернуть',
  studioBrushSize: 'Размер кисти',
  studioBrushUndo: 'Назад',
  studioBrushClear: 'Сбросить кисть',
  studioBrushHint: 'Проведите по фото, чтобы убрать остатки фона или восстановить края.',
  studioCompareOriginal: 'Оригинал',
  studioAutoMatchLight: 'Подогнать свет к одежде',
  studioFaceNotFound: 'Лицо не найдено — можно выровнять фото и костюм вручную.',
  studioFlip: 'Отразить',
  studioLookOriginal: 'Оригинал',
  studioLookStudio: 'Студия',
  studioLookBright: 'Яркий',
  studioLookCrisp: 'Чёткий',
  studioLookBw: 'Ч/Б',
  studioAutoWB: 'Авто баланс белого',
  studioWarmth: 'Теплота',
  studioSaturation: 'Насыщенность',
  studioSkinSmooth: 'Сглаживание кожи',
  studioClarity: 'Чёткость',
  studioVignette: 'Виньетка',
  studioColorPresetsLabel: 'Цветовые стили',
  studioJpgQuality: 'Качество JPG',
  studioEstimatedSize: 'Примерный размер',
  studioSheetGuides: 'Линии реза',
  studioSheetCountLabel: 'Копий на листе 10×15',
  studioDownloadPng: 'Скачать PNG (без потерь)',
  studioCheckFrameOk: 'Лицо по центру',
  studioCheckTilt: 'Небольшой наклон',
  studioCheckNoFace: 'Настройте вручную',
  studioCheckLightOk: 'Свет хороший',
  studioCheckLightDark: 'Темновато',
  studioCheckLightBright: 'Слишком светло',
  studioCheckBgClean: 'Фон заменён',
  studioCheckBgOrig: 'Исходный фон',
  studioPresetDesc: {
    p3x4: 'Стандарт для анкет и документов',
    passport: 'Паспорт и виза (35×45 мм)',
    p2x2: 'Виза США (2×2")',
    pdv: 'Green Card / DV Lottery (600×600 px)',
    p4x6: 'Крупное фото на документы',
    p9x16: 'Вертикальный формат',
    p1x1: 'Квадратное фото и пропуск',
  },
  studioCameraBtn: 'Камера',
  studioCameraTitle: 'Живая портретная камера',
  studioCameraHint: 'Разместите лицо внутри овала и сделайте снимок',
  studioCameraCapture: 'Сделать фото',
  studioCameraSwitch: 'Сменить камеру',
  studioCameraTimer: 'Таймер 3 сек.',
  studioCameraError: 'Нет доступа к камере или камера не найдена. Вы можете загрузить фото из галереи.',
  studioBgTransparent: 'Прозрачный',
  studioBgEdgeShift: 'Сдвиг края',
  studioShadowsLift: 'Осветлить тени',
  studioAutoStudioBtn: 'Авто студия',
  studioTargetSizeLabel: 'Лимит размера файла',
  studioTargetSizeAuto: 'Авто',
  studioSheetFormatLabel: 'Формат листа печати',
  studioDownloadPdfSheet: 'PDF лист (1:1)',
  studioShareBtn: 'Поделиться',
  studioCheckHeadClose: 'Голова слишком близко',
  studioCheckHeadFar: 'Голова слишком далеко',
  studioCheckLowRes: 'Низкое разрешение',
  studioCheckSharpOk: 'Высокое качество',
  studioSheetPreviewLabel: 'Предпросмотр печати',
  expiryFieldLabel: 'Срок действия',
  expiryAlertsTitle: 'Истекающие документы',
  expiryAlertsSummary: (expired, soon) => {
    const parts: string[] = [];
    if (expired > 0) parts.push(`${expired} просрочено`);
    if (soon > 0) parts.push(`${soon} скоро истекает`);
    return parts.join(' · ');
  },
  expiryExpiredBadge: 'Просрочен',
  expiryDaysLeftBadge: (days) => (days === 0 ? 'Истекает сегодня' : `Осталось ${days} дн.`),
  expiryExpiredDaysAgo: (days) => `Истёк ${days} дн. назад`,
  expiryShowAllBtn: (count) => `Показать все (${count})`,
  expiryCollapseBtn: 'Свернуть',
  expiryOpenDocAria: (title) => `Открыть ${title}`,

  detailsSectionToggle: 'Дополнительно (серия, ПИНФЛ, срок)',
  fieldDocNumber: 'Серия / Номер',
  docNumberPlaceholder: 'Например: AA 1234567',
  fieldPinfl: 'ПИНФЛ (JSHSHIR)',
  pinflPlaceholder: '14 цифр',
  fieldIssuedDate: 'Дата выдачи',
  copyFieldAria: (label) => `Скопировать ${label}`,
  fieldCopied: 'Скопировано',
  quickCopyHeading: 'Быстрое копирование',

  pagesLabel: 'Страницы',
  pageCounter: (current, total) => `${current} / ${total}`,
  pagesCountBadge: (count) => `${count} стр.`,
  addPageBtn: 'Добавить страницу',
  addPageLimitHint: (max) => `Максимум ${max} страниц`,
  removePageAria: (n) => `Удалить страницу ${n}`,
  movePageLeftAria: 'Переместить раньше',
  movePageRightAria: 'Переместить позже',
  exportPdfBtn: 'Скачать PDF',
  exportingPdfBtn: 'Создание PDF…',
  pdfExportSuccess: 'PDF файл скачан',
  pdfExportError: 'Не удалось создать PDF.',
  pageLoadingText: 'Загрузка страницы…',
  prevPageAria: 'Предыдущая страница',
  nextPageAria: 'Следующая страница',

  scanDocBtn: 'Сканер',
  scannerTitle: 'Сканер документов',
  scannerSubtitle: 'Выравнивание углов и чёткий ч/б фильтр (бесплатно, офлайн)',
  scannerTakePhotoBtn: 'Снять камерой',
  scannerPickGalleryBtn: 'Из галереи',
  scannerStepCrop: '1. Углы',
  scannerStepFilter: '2. Фильтр',
  scannerApplyCropBtn: 'Выровнять',
  scannerBackToCropBtn: 'Изменить углы',
  scannerRotateBtn: 'Повернуть',
  scannerResetCornersBtn: 'Сброс',
  scannerDragCornersHint: 'Перетащите 4 точки точно по углам документа',
  scannerFilterOriginal: 'Оригинал',
  scannerFilterEnhanced: 'Яркий цвет',
  scannerFilterBw: 'Ч/Б текст',
  scannerFilterGray: 'Оттенки серого',
  scannerSaveScanBtn: 'Использовать скан',
  scannerAddAsPageBtn: 'Добавить как страницу',
  scannerProcessing: 'Обработка…',
  scannerErrLoad: 'Не удалось открыть изображение. Выберите другое фото.',

  editDocBtn: 'Изменить',
  editModalTitle: 'Редактировать данные документа',
  toastDocUpdated: (title) => `«${title}» обновлён`,
  copyAllBtn: 'Скопировать всё',
  addToCalendarBtn: 'В календарь (.ics)',
  calendarExportSuccess: 'Напоминание (.ics) скачано',
  scannerAutoDetectBtn: 'Авто-углы',
  scannerAutoDetectedHint: 'Края найдены — при необходимости поправьте углы',
  scannerBrightness: 'Яркость',
  scannerContrast: 'Контраст',
  scannerCompareOriginal: 'Оригинал',
  sharePdfBtn: 'Поделиться PDF',
  downloadImageBtn: 'Скачать фото',
  zoomInAria: 'Увеличить',
  zoomOutAria: 'Уменьшить',
  zoomResetAria: 'Сбросить масштаб',
  scanNextPageBtn: 'Сканировать страницу',
  pinflCounter: (len) => `${len}/14 цифр`,
  expiryFilterAll: 'Все',
  expiryFilterExpiring: 'Скоро истекает',
};

export const DICTS: Record<AppLang, TranslationDict> = { uz: UZ, en: EN, ru: RU };

interface LanguageContextValue {
  lang: AppLang;
  hasChosenLang: boolean;
  setLang: (lang: AppLang) => void;
  t: TranslationDict;
  formatDateLocalized: (dateStr?: string) => string | null;
  formatDateTimeLocalized: (iso: string) => string;
  formatExpiryLocalized: (expiresAt: string | null) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readStoredLang(): AppLang | null {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    if (val === 'uz' || val === 'en' || val === 'ru') return val;
  } catch {
    // ignore
  }
  return null;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [storedLang, setStoredLang] = useState<AppLang | null>(() => readStoredLang());
  const lang: AppLang = storedLang ?? 'uz';
  const hasChosenLang = storedLang !== null;

  const setLang = (next: AppLang) => {
    setStoredLang(next);
    trackEvent('language_selected', { lang: next });
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = DICTS[lang].pageTitle;
  }, [lang]);

  const value = useMemo<LanguageContextValue>(() => {
    const t = DICTS[lang];

    const formatDateLocalized = (dateStr?: string): string | null => {
      if (!dateStr) return null;
      const parts = dateStr.split('-');
      if (parts.length !== 3) return dateStr;
      const [year, month, day] = parts;
      const mIndex = Number(month) - 1;
      if (mIndex < 0 || mIndex > 11 || Number.isNaN(Number(day))) return dateStr;
      return `${Number(day)} ${t.months[mIndex]} ${year}`;
    };

    const formatDateTimeLocalized = (iso: string): string => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      const day = d.getDate();
      const month = t.months[d.getMonth()];
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${day} ${month}, ${hh}:${mm}`;
    };

    const formatExpiryLocalized = (expiresAt: string | null): string => {
      if (!expiresAt) return t.unlimitedLabel;
      const diffMs = new Date(expiresAt).getTime() - Date.now();
      if (diffMs <= 0) return t.expiredLabel;
      const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
      if (days <= 0) return t.expiresToday;
      return t.expiresInDays(days);
    };

    return {
      lang,
      hasChosenLang,
      setLang,
      t,
      formatDateLocalized,
      formatDateTimeLocalized,
      formatExpiryLocalized,
    };
  }, [lang, hasChosenLang]);

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
