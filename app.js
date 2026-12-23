// Quantum Bank ATM controller
(function () {
  'use strict';

  const CONFIG = Object.freeze({
    DATA_MODE: 'localStorage', // Change to 'sqlServerApi' for backend REST integration
    API_BASE_URL: '/api/v1',
    STORAGE_KEY: 'quantum_bank_atm_state_v3',
    TERMINAL_ID: '1925916',
    LOCATION: 'SM MOA',
    MAX_PIN_ATTEMPTS: 3,

    // Hardware timings (ms)
    SLIDESHOW_MS: 5500,
    CARD_READ_MS: 1600,
    PROCESSING_MS: 1800,
    CAM_COUNT_MS: 2200,
    RECEIPT_PRINT_MS: 1600,
    FAREWELL_MS: 3000,
    ABORT_HOLD_MS: 5000,
    RECEIPT_CHOICE_SECS: 12,
    CARD_TAKE_SECS: 30,
    CASH_TAKE_SECS: 30,
    URGENT_WARN_AT_SECS: 10,
    IDLE_BEFORE_MODAL_MS: 45000,
    IDLE_MODAL_SECS: 15,

    // ATM & payment rail limits
    LIMITS: {
      NOTE_MULTIPLE: 100,
      WITHDRAW_SINGLE_MAX: 20000,
      WITHDRAW_MAX_BILLS: 40,
      WITHDRAW_DAILY_MAX: 50000,
      CAM_MAX_BILLS: 100,
      DEPOSIT_DAILY_MAX: 100000,
      INSTAPAY_DAILY_MAX: 100000
    },
    RAILS: {
      internal: {
        id: 'internal',
        name: 'Quantum Internal',
        fee: 0,
        txnLimit: 500000,
        dailyLimit: 1000000,
        settlement: 'Instant on-us credit'
      },
      instapay: {
        id: 'instapay',
        name: 'InstaPay',
        fee: 15,
        txnLimit: 50000,
        dailyLimit: 100000,
        settlement: '24/7 Real-Time (<20 seconds)'
      },
      pesonet: {
        id: 'pesonet',
        name: 'PESONet',
        fee: 0,
        txnLimit: 500000,
        dailyLimit: 1000000,
        settlement: 'Banking days batch: 10:00 AM / 1:00 PM / 4:00 PM PHT'
      }
    }
  });

  // Registered ATM users (authenticated by 4-digit PIN)
  const USER_PROFILES = Object.freeze([
    {
      userId: 'USER-001',
      pin: '1234',
      fullName: 'Juan Dela Cruz',
      cardMasked: '************1234',
      savings: { id: 'ACC-JDC-SAV', number: '1042-6104-1234', balance: 84520.00, dailyWithdrawn: 2000, dailyDeposited: 0, dailyTransferred: 5000 },
      checking: { id: 'ACC-JDC-CHK', number: '2091-3308-5180', balance: 31850.50, dailyWithdrawn: 0, dailyDeposited: 3000, dailyTransferred: 0 },
      contacts: ['BPI ••••3412 · Maria Dela Cruz', 'GCash 0917••••208', 'Metrobank ••••7740', 'BDO ••••5190 · Ramon Cruz', 'Maya 0918••••614'],
      bills: { meralco: '1048291042', pldt: '0289104412', sss: 'S2612000192840', maynilad: '77401928', globe: '09174208811' }
    },
    {
      userId: 'USER-002',
      pin: '0625',
      fullName: 'Lowen Dabi',
      cardMasked: '************8421',
      savings: { id: 'ACC-LWD-SAV', number: '1042-8839-4102', balance: 148750.50, dailyWithdrawn: 4000, dailyDeposited: 0, dailyTransferred: 12500 },
      checking: { id: 'ACC-LWD-CHK', number: '2091-5520-7784', balance: 62420.00, dailyWithdrawn: 0, dailyDeposited: 5000, dailyTransferred: 0 },
      contacts: ['BPI ••••6204 · Elena Dabi', 'GCash 0917••••492', 'Metrobank ••••1920', 'BDO ••••9014 · Carlo Mendoza', 'Maya 0918••••307'],
      bills: { meralco: '1029448831', pldt: '0298412049', sss: 'S2612000481920', maynilad: '88414810', globe: '09178855118' }
    },
    {
      userId: 'USER-003',
      pin: '1216',
      fullName: 'Kyle Benedict Yodico',
      cardMasked: '************1216',
      savings: { id: 'ACC-KBY-SAV', number: '1042-7412-1216', balance: 112340.75, dailyWithdrawn: 5000, dailyDeposited: 0, dailyTransferred: 8500 },
      checking: { id: 'ACC-KBY-CHK', number: '2091-4890-9043', balance: 45900.00, dailyWithdrawn: 0, dailyDeposited: 4000, dailyTransferred: 0 },
      contacts: ['BPI ••••8815 · Marco Yodico', 'GCash 0917••••731', 'Metrobank ••••4519', 'BDO ••••3302 · Paolo Reyes', 'Maya 0919••••824'],
      bills: { meralco: '1092741216', pldt: '0291408821', sss: 'S2612000631216', maynilad: '66219043', globe: '09176121604' }
    },
    {
      userId: 'USER-004',
      pin: '0509',
      fullName: 'Natalie Quilinguen',
      cardMasked: '************0409',
      savings: { id: 'ACC-NTQ-SAV', number: '1042-5291-0409', balance: 176890.25, dailyWithdrawn: 3000, dailyDeposited: 0, dailyTransferred: 6000 },
      checking: { id: 'ACC-NTQ-CHK', number: '2091-6642-3815', balance: 53120.00, dailyWithdrawn: 0, dailyDeposited: 6000, dailyTransferred: 0 },
      contacts: ['BPI ••••4920 · Camille Quilinguen', 'GCash 0917••••904', 'Metrobank ••••6301', 'BDO ••••7418 · Andrea Lim', 'Maya 0918••••409'],
      bills: { meralco: '1052910409', pldt: '0284190409', sss: 'S2612000720409', maynilad: '52913815', globe: '09179040922' }
    },
    {
      userId: 'USER-005',
      pin: '0519',
      fullName: 'Jomari Berras',
      cardMasked: '************0419',
      savings: { id: 'ACC-JMB-SAV', number: '1042-9035-0419', balance: 95680.00, dailyWithdrawn: 3000, dailyDeposited: 0, dailyTransferred: 4200 },
      checking: { id: 'ACC-JMB-CHK', number: '2091-7184-6270', balance: 39450.00, dailyWithdrawn: 0, dailyDeposited: 2000, dailyTransferred: 0 },
      contacts: ['BPI ••••2741 · Miguel Berras', 'GCash 0917••••519', 'Metrobank ••••8194', 'BDO ••••6025 · Kevin Tan', 'Maya 0919••••419'],
      bills: { meralco: '1090350419', pldt: '0287350419', sss: 'S2612000840419', maynilad: '90356270', globe: '09175041933' }
    }
  ]);

  // Philippine banks and e-wallets
  const PH_INSTITUTIONS = Object.freeze([
    { id: 'quantum-bank', name: 'Quantum Bank', short: 'Quantum', category: 'bank', logoPath: 'assets/logos/quantum-bank-dark.svg', rails: ['internal'], acctLabel: 'Quantum Bank Account Number', minLen: 12, maxLen: 12 },
    { id: 'bdo', name: 'BDO Unibank', short: 'BDO', category: 'bank', logoPath: 'assets/logos/bdo.svg', rails: ['instapay', 'pesonet'], acctLabel: 'BDO Account Number', minLen: 10, maxLen: 12 },
    { id: 'bpi', name: 'BPI', short: 'BPI', category: 'bank', logoPath: 'assets/logos/bpi.svg', rails: ['instapay', 'pesonet'], acctLabel: 'BPI Account Number', minLen: 10, maxLen: 10 },
    { id: 'metrobank', name: 'Metrobank', short: 'MBTC', category: 'bank', logoPath: 'assets/logos/metrobank.svg', rails: ['instapay', 'pesonet'], acctLabel: 'Metrobank Account Number', minLen: 10, maxLen: 13 },
    { id: 'landbank', name: 'LandBank', short: 'LBP', category: 'bank', logoPath: 'assets/logos/landbank.svg', rails: ['instapay', 'pesonet'], acctLabel: 'LandBank Account Number', minLen: 10, maxLen: 10 },
    { id: 'unionbank', name: 'UnionBank', short: 'UBP', category: 'bank', logoPath: 'assets/logos/unionbank.svg', rails: ['instapay', 'pesonet'], acctLabel: 'UnionBank Account Number', minLen: 12, maxLen: 12 },
    { id: 'pnb', name: 'PNB', short: 'PNB', category: 'bank', logoPath: 'assets/logos/pnb.svg', rails: ['instapay', 'pesonet'], acctLabel: 'PNB Account Number', minLen: 12, maxLen: 12 },
    { id: 'security-bank', name: 'Security Bank', short: 'SBC', category: 'bank', logoPath: 'assets/logos/security-bank.svg', rails: ['instapay', 'pesonet'], acctLabel: 'Security Bank Account Number', minLen: 10, maxLen: 13 },
    { id: 'rcbc', name: 'RCBC', short: 'RCBC', category: 'bank', logoPath: 'assets/logos/rcbc.svg', rails: ['instapay', 'pesonet'], acctLabel: 'RCBC Account Number', minLen: 10, maxLen: 10 },
    { id: 'chinabank', name: 'Chinabank', short: 'CBC', category: 'bank', logoPath: 'assets/logos/chinabank.svg', rails: ['instapay', 'pesonet'], acctLabel: 'Chinabank Account Number', minLen: 10, maxLen: 12 },
    { id: 'psbank', name: 'PSBank', short: 'PSB', category: 'bank', logoPath: 'assets/logos/psbank.svg', rails: ['instapay', 'pesonet'], acctLabel: 'PSBank Account Number', minLen: 12, maxLen: 12 },
    { id: 'eastwest', name: 'EastWest Bank', short: 'EWB', category: 'bank', logoPath: 'assets/logos/eastwest.svg', rails: ['instapay', 'pesonet'], acctLabel: 'EastWest Account Number', minLen: 12, maxLen: 12 },
    { id: 'gcash', name: 'GCash', short: 'GCash', category: 'ewallet', logoPath: 'assets/logos/gcash.svg', rails: ['instapay'], acctLabel: 'GCash Mobile Number', minLen: 11, maxLen: 11, isMobile: true },
    { id: 'maya', name: 'Maya', short: 'Maya', category: 'ewallet', logoPath: 'assets/logos/maya.svg', rails: ['instapay', 'pesonet'], acctLabel: 'Maya Mobile / Account Number', minLen: 11, maxLen: 12 },
    { id: 'gotyme', name: 'GoTyme Bank', short: 'GoTyme', category: 'ewallet', logoPath: 'assets/logos/gotyme.svg', rails: ['instapay', 'pesonet'], acctLabel: 'GoTyme Account Number', minLen: 12, maxLen: 12 },
    { id: 'maribank', name: 'MariBank', short: 'MariBank', category: 'ewallet', logoPath: 'assets/logos/maribank.svg', rails: ['instapay', 'pesonet'], acctLabel: 'MariBank Account Number', minLen: 10, maxLen: 12 }
  ]);

  // Philippine billers
  const PH_BILLERS = Object.freeze([
    { id: 'meralco', name: 'Meralco', short: 'Meralco', category: 'utilities', logoPath: 'assets/logos/meralco.svg', refLabel: 'Customer Account Number (CAN)', minLen: 10, maxLen: 10, fee: 0, noteKey: 'bills.note24h' },
    { id: 'maynilad', name: 'Maynilad', short: 'Maynilad', category: 'utilities', logoPath: 'assets/logos/maynilad.svg', refLabel: 'Contract Account Number', minLen: 8, maxLen: 8, fee: 0, noteKey: 'bills.noteNextDay' },
    { id: 'manila-water', name: 'Manila Water', short: 'MWCI', category: 'utilities', logoPath: 'assets/logos/manila-water.svg', refLabel: 'Contract Account Number', minLen: 8, maxLen: 8, fee: 0, noteKey: 'bills.noteNextDay' },
    { id: 'pldt', name: 'PLDT', short: 'PLDT', category: 'telecom', logoPath: 'assets/logos/pldt.svg', refLabel: 'PLDT Account Number', minLen: 10, maxLen: 10, fee: 0, noteKey: 'bills.noteRealtime' },
    { id: 'globe', name: 'Globe Telecom', short: 'Globe', category: 'telecom', logoPath: 'assets/logos/globe.svg', refLabel: 'Globe Account / Mobile Number', minLen: 9, maxLen: 11, fee: 0, noteKey: 'bills.noteRealtime' },
    { id: 'converge-ict', name: 'Converge ICT', short: 'Converge', category: 'telecom', logoPath: 'assets/logos/converge-ict.svg', refLabel: 'Converge Account Number', minLen: 10, maxLen: 13, fee: 0, noteKey: 'bills.note24h' },
    { id: 'sss', name: 'SSS', short: 'SSS', category: 'government', logoPath: 'assets/logos/sss.svg', refLabel: 'Payment Reference Number (PRN)', minLen: 10, maxLen: 16, alphanumeric: true, fee: 10, noteKey: 'bills.noteRealtimePrn' },
    { id: 'pag-ibig', name: 'Pag-IBIG Fund', short: 'Pag-IBIG', category: 'government', logoPath: 'assets/logos/pag-ibig.svg', refLabel: 'Pag-IBIG MID / RTN Number', minLen: 12, maxLen: 12, fee: 5, noteKey: 'bills.note2DaysFee5' },
    { id: 'philhealth', name: 'PhilHealth', short: 'PhilHealth', category: 'government', logoPath: 'assets/logos/philhealth.svg', refLabel: 'PhilHealth PIN / SPA', minLen: 12, maxLen: 14, fee: 5, noteKey: 'bills.note2DaysFee5' }
  ]);

  const MONTHS_SHORT = Object.freeze({
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    fil: ['Ene', 'Peb', 'Mar', 'Abr', 'May', 'Hun', 'Hul', 'Ago', 'Set', 'Okt', 'Nob', 'Dis']
  });

  // Bilingual UI strings (EN / FIL)
  const I18N = {
    en: {
      'a11y.skip': 'Skip to ATM screen',
      'cardRead.title': 'Reading your card...',
      'cardRead.sub': 'Please do not remove your card.',
      'pin.title': 'Enter your 4-digit PIN using the physical keypad.',
      'pin.cover': 'Always cover the keypad with your hand.',
      'pin.attempts': '{rem} of {max} attempts remaining',
      'pin.errWrong': 'Incorrect PIN. {rem} attempt(s) remaining.',
      'pin.ariaDigits': '{count} of 4 PIN digits entered',
      'pin.blockedTitle': 'Card Temporarily Blocked',
      'pin.blockedDesc': 'Three consecutive incorrect PIN entries were detected. For your protection, this card has been temporarily blocked. Please call our 24-hour hotline at (02) 8888-7200 or visit any Quantum Bank branch.',
      'pin.returnHome': 'Return to Home',
      'menu.title': 'Select a Transaction',
      'menu.withdraw': 'Withdraw Cash',
      'menu.deposit': 'Deposit Cash',
      'menu.balance': 'Balance Inquiry',
      'menu.transfer': 'Fund Transfer',
      'menu.bills': 'Pay Bills',
      'menu.history': 'Transaction History',
      'menu.changePin': 'Change PIN',
      'menu.exit': 'Exit / Return Card',
      'common.mainMenu': 'Main Menu',
      'common.account': 'Account',
      'common.clear': 'Clear',
      'common.continue': 'Continue',
      'common.cancel': 'Cancel',
      'common.back': 'Back',
      'common.yes': 'YES',
      'common.no': 'NO',
      'privacy.show': 'Show',
      'privacy.hide': 'Hide',
      'withdraw.title': 'Withdraw Cash',
      'withdraw.subtitle': 'Multiples of ₱100 · Max ₱20,000 per withdrawal · Max 40 bills · ₱50,000 daily limit.',
      'withdraw.other': 'Other Amount',
      'withdraw.customLabel': 'Other Amount (PHP)',
      'withdraw.noteMix': 'Note Mix:',
      'withdraw.mixStandard': 'Standard (₱1,000 / ₱500 / ₱100)',
      'withdraw.mixSmall': 'Small Bills (₱500 / ₱100)',
      'withdraw.amount': 'Withdrawal Amount',
      'withdraw.bills': 'Estimated Bills',
      'withdraw.dispensedNotes': 'Dispensed Notes',
      'withdraw.dailyLeft': 'Remaining Daily Limit',
      'withdraw.acquirerFee': 'BSP Acquirer Fee',
      'withdraw.feeOnUs': '₱0.00 (On-Us)',
      'withdraw.billsCount': '{text} ({bills} / 40 bills)',
      'withdraw.notesSummary': '{text} ({bills} bills)',
      'withdraw.errMultiple': 'Withdrawal amount must be in multiples of ₱100.',
      'withdraw.errSingleMax': 'Maximum {max} per single ATM withdrawal.',
      'withdraw.errMaxBills': 'Exceeds {max}-bill dispenser limit ({bills} bills). Switch to Standard Mix or lower amount.',
      'withdraw.errDailyLeft': 'Exceeds remaining daily ATM withdrawal limit ({left}).',
      'withdraw.errInsufficient': 'Insufficient available balance for this withdrawal.',
      'withdraw.confirmTitle': 'Confirm Cash Withdrawal',
      'withdraw.feeDiscTitle': 'BSP Acquirer Fee Disclosure',
      'withdraw.feeDiscCopy': 'On-Us Quantum Bank ATM transaction — ₱0.00 acquirer fee applies.',
      'withdraw.totalDebit': 'Total Debit',
      'withdraw.proceed': 'Proceed with Withdrawal',
      'cam.title': 'Deposit Cash',
      'cam.reminder': 'Insert flat, unfolded ₱100, ₱500, or ₱1,000 bills (max 100 bills). Remove clips or staples. This machine does not dispense change — please insert the exact amount.',
      'cam.destAcct': 'Destination Account',
      'cam.addNotes': 'Insert Bills into Cash Bin',
      'cam.bills1000': '₱1,000 Bills',
      'cam.bills500': '₱500 Bills',
      'cam.bills100': '₱100 Bills',
      'cam.billsInBin': 'Bills in Bin',
      'cam.billsInBinVal': '{count} / {max} bills',
      'cam.estimatedTotal': 'Estimated Total',
      'cam.dailyLeft': 'Daily Deposit Limit Left',
      'cam.quickBundles': 'Quick Bundles',
      'cam.clearBin': 'Clear Bin',
      'cam.closeCount': 'Close Bin & Count Notes',
      'cam.errMaxBills': 'Maximum {max} bills accepted per deposit.',
      'cam.errDailyLeft': 'Exceeds remaining daily cash deposit limit ({left}).',
      'cam.countingTitle': 'Counting and verifying notes...',
      'cam.countingSub': 'Please wait while the cash acceptor checks each bill.',
      'cam.verifyTitle': 'Verified Cash Deposit Summary',
      'cam.totalVerified': 'Total Notes Verified',
      'cam.billCount': '{count} bill(s)',
      'cam.totalDepositTo': 'Total Deposit to',
      'cam.returnCancel': 'Return Cash / Cancel',
      'cam.addCash': 'Add Cash',
      'cam.confirmDeposit': 'Confirm Deposit',
      'cam.toastReturned': 'Cash returned from deposit bin.',
      'transfer.title': 'Fund Transfer',
      'transfer.subtitle': 'Quantum Internal (₱0 fee, instant), InstaPay (24/7 real-time, max ₱50,000), or PESONet (10 AM / 1 PM / 4 PM PHT).',
      'transfer.searchPlaceholder': 'Search Quantum Bank, PH banks & e-wallets...',
      'transfer.filterAll': 'All (16)',
      'transfer.filterBanks': 'Banks',
      'transfer.filterEwallets': 'E-Wallets',
      'transfer.noMatch': 'No matching Philippine bank or e-wallet.',
      'transfer.fromAcct': 'From Account',
      'transfer.paymentRail': 'Payment Rail',
      'transfer.pillOnUs': 'On-Us Instant',
      'transfer.metaInternal': 'Fee ₱0.00 · Limit ₱500,000 · Instant on-us credit',
      'transfer.metaInstapay': 'Fee ₱15.00 · Limit ₱50,000',
      'transfer.pillBatch': 'Batch',
      'transfer.metaPesonet': 'Fee ₱0.00 · 10A/1P/4P PHT',
      'transfer.recipientAcct': 'Recipient Account',
      'transfer.recipientName': 'Recipient Name',
      'transfer.amountLabel': 'Amount (PHP)',
      'transfer.refNote': 'Reference Note',
      'transfer.optionalPlaceholder': 'Optional',
      'transfer.reviewBtn': 'Validate Payee & Review',
      'transfer.digitsPlaceholder': '{n} digits',
      'transfer.digitsRangePlaceholder': '{min}–{max} digits',
      'transfer.errDigits': '{inst} requires {len} digits.',
      'transfer.errSameAcct': 'Source and recipient accounts cannot be the same.',
      'transfer.errRecName': 'Enter the recipient name.',
      'transfer.errAmount': 'Enter a valid PHP transfer amount.',
      'transfer.errLimit': 'Exceeds {rail} per-transaction limit ({limit}).',
      'transfer.errInsufficient': 'Insufficient balance (need {need}).',
      'transfer.confirmTitle': 'Confirm Fund Transfer',
      'transfer.railInstant': 'Instant',
      'transfer.railRealTime': 'Real-Time',
      'transfer.railBatch': 'Batch',
      'transfer.settleInternal': 'Instant on-us credit',
      'transfer.settleInstapay': '24/7 Real-Time (<20 seconds)',
      'transfer.settlePesonet': 'Banking days batch: 10:00 AM / 1:00 PM / 4:00 PM PHT',
      'transfer.payeeTitleInternal': 'Quantum Bank Account Verification',
      'transfer.payeeTitleExternal': 'Payee Validation Readiness (PNPI / InstaPay Mar 1, 2027)',
      'transfer.payeeChecking': 'Checking {inst} recipient account...',
      'transfer.payeeVerifiedInternal': 'Quantum Bank account verified ({acct}).',
      'transfer.payeeFormatInternal': 'Quantum Bank account format verified via Quantum Internal.',
      'transfer.payeeFormatExternal': '{inst} directory format verified via {rail}.',
      'transfer.lblFrom': 'From Account',
      'transfer.lblInstitution': 'Receiving Institution',
      'transfer.lblRecNum': 'Recipient Number',
      'transfer.lblRecName': 'Recipient Name',
      'transfer.lblAmount': 'Transfer Amount',
      'transfer.lblFee': 'Rail Fee',
      'transfer.lblSettlement': 'Clearing / Settlement',
      'transfer.lblTotal': 'Total Debit',
      'transfer.authorizeBtn': 'Authorize Transfer',
      'bills.title': 'Pay Bills',
      'bills.subtitle': 'Utilities, telecom, and Philippine government agencies.',
      'bills.searchPlaceholder': 'Search Meralco, PLDT, SSS, Pag-IBIG...',
      'bills.filterAll': 'All (9)',
      'bills.filterUtilities': 'Utilities',
      'bills.filterTelecom': 'Telecom',
      'bills.filterGov': 'Government',
      'bills.noMatch': 'No matching biller.',
      'bills.catUtilities': 'Utilities',
      'bills.catTelecom': 'Telecom',
      'bills.catGovernment': 'Government',
      'bills.note24h': 'Posts within 24 hours',
      'bills.noteNextDay': 'Posts next banking day',
      'bills.noteRealtime': 'Real-time posting',
      'bills.noteRealtimePrn': 'Real-time PRN posting · ₱10 fee',
      'bills.note2DaysFee5': 'Posts in 2 banking days · ₱5 fee',
      'bills.payFrom': 'Pay From Account',
      'bills.memberName': 'Account / Member Name',
      'bills.amountLabel': 'Amount (PHP)',
      'bills.convFee': 'Convenience Fee',
      'bills.reviewBtn': 'Review Bill Payment',
      'bills.errRefDigits': '{biller} requires {len} digits.',
      'bills.errRefChars': '{biller} requires {len} characters.',
      'bills.errSub': 'Enter the account or member name.',
      'bills.errAmount': 'Enter a valid PHP bill amount.',
      'bills.errInsufficient': 'Insufficient balance (need {need}).',
      'bills.confirmTitle': 'Confirm Bill Payment',
      'bills.lblBiller': 'Biller',
      'bills.lblRef': 'Reference',
      'bills.lblMember': 'Member / Account Holder',
      'bills.lblSource': 'Source Account',
      'bills.lblAmount': 'Bill Amount',
      'bills.lblFee': 'Convenience Fee',
      'bills.lblTotal': 'Total Debit',
      'bills.payNowBtn': 'Pay Bill Now',
      'balance.title': 'Balance Inquiry',
      'balance.subtitle': 'Available and ledger PHP balances across your Quantum Bank accounts.',
      'balance.available': 'Available Balance',
      'balance.ledger': 'Ledger Balance',
      'balance.atmLimitLeft': 'ATM Limit Left',
      'balance.instapayLimitLeft': 'InstaPay Limit Left',
      'balance.statusActive': 'Active',
      'balance.ecoNote': 'No paper receipt is printed for on-screen balance inquiry unless requested.',
      'balance.requestSlip': 'Request Balance Slip',
      'history.title': 'Transaction History',
      'history.subtitle': 'Select any row to inspect its thermal receipt summary.',
      'history.filterAll': 'All',
      'history.filterWithdraw': 'Withdraw',
      'history.filterDeposit': 'Deposit',
      'history.filterTransfer': 'Transfer',
      'history.filterBills': 'Bills',
      'history.allAccounts': 'All Accounts',
      'history.sortNewest': 'Newest First',
      'history.sortOldest': 'Oldest First',
      'history.sortHighest': 'Highest Amount',
      'history.sortLowest': 'Lowest Amount',
      'history.searchPlaceholder': 'Search ref, bank, biller...',
      'history.colDate': 'Date & Time',
      'history.colRef': 'Reference ID',
      'history.colDesc': 'Description',
      'history.colType': 'Type',
      'history.colAmount': 'Amount',
      'history.colBalAfter': 'Balance After',
      'history.colSummary': 'Summary',
      'history.viewBtn': 'View',
      'history.empty': 'No matching transactions found.',
      'history.typeWithdraw': 'WITHDRAW',
      'history.typeDeposit': 'DEPOSIT',
      'history.typeTransfer': 'TRANSFER',
      'history.typeBill': 'BILL',
      'changePin.title': 'Change PIN',
      'changePin.subtitle': 'Enter your current PIN and choose a new 4-digit PIN using the physical keypad.',
      'changePin.current': 'Current 4-Digit PIN',
      'changePin.next': 'New 4-Digit PIN',
      'changePin.confirm': 'Confirm New 4-Digit PIN',
      'changePin.submit': 'Update PIN',
      'changePin.updating': 'Updating your PIN...',
      'changePin.success': 'PIN updated successfully.',
      'changePin.ariaDigits': '{count} of 4 digits entered',
      'changePin.errIncomplete': 'Please complete all three 4-digit PIN fields.',
      'changePin.errCurrent': 'Current PIN is incorrect.',
      'changePin.errSame': 'New PIN must be different from your current PIN.',
      'changePin.errMismatch': 'New PIN and confirmation do not match.',
      'changePin.errInUse': 'That PIN is unavailable. Please choose a different 4-digit PIN.',
      'hw.procDefault': 'Processing your transaction...',
      'hw.procDeposit': 'Crediting cash deposit...',
      'hw.procTransfer': 'Processing transfer...',
      'hw.procBill': 'Processing bill payment...',
      'hw.pleaseWait': 'Please wait.',
      'hw.rcptTitle': 'Would you like a printed receipt?',
      'hw.rcptTimer': 'Automatically selecting NO in {secs}s',
      'hw.takeCardTitle': 'PLEASE TAKE YOUR CARD',
      'hw.takeCardBeforeCash': 'Collect your card before cash is dispensed.',
      'hw.takeCardExit': 'Please remove your card to finish your session.',
      'hw.takeCardUrgent': 'Please take your card immediately — warning tone active!',
      'hw.cardPrompt': 'Click anywhere on the screen once you have removed your card.',
      'hw.cardRetainedTitle': 'Card retained for your security',
      'hw.cardRetainedSub': 'Withdrawal aborted and reversed. Please call (02) 8888-7200 or visit any Quantum Bank branch.',
      'hw.dispensingTitle': 'Dispensing cash...',
      'hw.dispensingBillSingle': '{text} (1 bill)',
      'hw.dispensingBills': '{text} ({bills} bills)',
      'hw.takeCashTitle': 'PLEASE TAKE YOUR CASH',
      'hw.takeCashUrgent': 'Please take your cash immediately before retraction!',
      'hw.takeCashBtn': 'Take Cash',
      'hw.cashRetractedTitle': 'Uncollected cash retracted into terminal safe for your protection',
      'hw.cashRetractedSub': 'Reference {ref} logged. Contact (02) 8888-7200 for account reconciliation.',
      'hw.printingTitle': 'Printing receipt...',
      'hw.slipTitle': 'Receipt Printed',
      'hw.slipSub': 'Thermal slip generated on terminal.',
      'hw.slipHistoryTitle': 'Transaction Slip Summary',
      'hw.slipHistorySub': 'Read-only thermal slip summary from ledger.',
      'hw.slipBackHistory': 'Back to History',
      'hw.slipHotline1': '24-HR HOTLINE: (02) 8888-7200',
      'hw.slipHotline2': 'THANK YOU FOR BANKING WITH US',
      'slip.date': 'DATE',
      'slip.time': 'TIME',
      'slip.location': 'LOCATION',
      'slip.tid': 'TERMINAL ID',
      'slip.receiptNo': 'RECEIPT NO.',
      'slip.cardNo': 'CARD NO.',
      'slip.txnType': 'TXN TYPE',
      'slip.rail': 'RAIL / CH.',
      'slip.details': 'DETAILS',
      'slip.amount': 'AMOUNT',
      'slip.fee': 'FEE',
      'slip.availBal': 'AVAIL. BAL.',
      'hw.anotherTitle': 'Would you like another transaction?',
      'hw.anotherSub': 'Select YES to return to the Main Menu, or NO to collect your card.',
      'hw.farewellTitle': 'Thank you for banking with Quantum Bank.',
      'idle.title': 'Do you need more time?',
      'idle.sub': 'Your session will end and return your card automatically.',
      'idle.no': 'NO, RETURN CARD',
      'idle.yes': 'YES, CONTINUE'
    },
    fil: {
      'a11y.skip': 'Lumaktaw sa ATM screen',
      'cardRead.title': 'Binabasa ang iyong card...',
      'cardRead.sub': 'Huwag munang alisin ang iyong card.',
      'pin.title': 'Ilagay ang iyong 4-digit PIN gamit ang pisikal na keypad.',
      'pin.cover': 'Laging takpan ng kamay ang keypad.',
      'pin.attempts': '{rem} sa {max} natitirang pagsubok',
      'pin.errWrong': 'Maling PIN. {rem} pagsubok na lang.',
      'pin.ariaDigits': '{count} sa 4 na digit ng PIN ang nailagay',
      'pin.blockedTitle': 'Pansamantalang Na-block ang Card',
      'pin.blockedDesc': 'Tatlong sunod-sunod na maling PIN ang nailagay. Para sa iyong seguridad, pansamantalang na-block ang card. Tumawag sa 24-hour hotline (02) 8888-7200 o bumisita sa branch.',
      'pin.returnHome': 'Bumalik sa Simula',
      'menu.title': 'Pumili ng Transaksyon',
      'menu.withdraw': 'Mag-withdraw ng Pera',
      'menu.deposit': 'Mag-deposit ng Pera',
      'menu.balance': 'Tingnan ang Balanse',
      'menu.transfer': 'Magpadala ng Pera',
      'menu.bills': 'Magbayad ng Bills',
      'menu.history': 'Kasaysayan ng Transaksyon',
      'menu.changePin': 'Palitan ang PIN',
      'menu.exit': 'Umalis / Kunin ang Card',
      'common.mainMenu': 'Pangunahing Menu',
      'common.account': 'Account',
      'common.clear': 'Burahin',
      'common.continue': 'Magpatuloy',
      'common.cancel': 'Kanselahin',
      'common.back': 'Bumalik',
      'common.yes': 'OO',
      'common.no': 'HINDI',
      'privacy.show': 'Ipakita',
      'privacy.hide': 'Itago',
      'withdraw.title': 'Mag-withdraw ng Pera',
      'withdraw.subtitle': 'Multiple ng ₱100 · Max ₱20,000 bawat withdraw · Max 40 papel · ₱50,000 arawang limit.',
      'withdraw.other': 'Ibang Halaga',
      'withdraw.customLabel': 'Ibang Halaga (PHP)',
      'withdraw.noteMix': 'Uri ng Papel:',
      'withdraw.mixStandard': 'Karaniwan (₱1,000 / ₱500 / ₱100)',
      'withdraw.mixSmall': 'Maliliit na Papel (₱500 / ₱100)',
      'withdraw.amount': 'Halagang Iwi-withdraw',
      'withdraw.bills': 'Bilang ng Perang Papel',
      'withdraw.dispensedNotes': 'Ilalabas na Perang Papel',
      'withdraw.dailyLeft': 'Natitirang Arawang Limit',
      'withdraw.acquirerFee': 'BSP Acquirer Fee',
      'withdraw.feeOnUs': '₱0.00 (On-Us)',
      'withdraw.billsCount': '{text} ({bills} / 40 papel)',
      'withdraw.notesSummary': '{text} ({bills} papel)',
      'withdraw.errMultiple': 'Ang halaga ng withdrawal ay dapat multiple ng ₱100.',
      'withdraw.errSingleMax': 'Maximum na {max} bawat ATM withdrawal.',
      'withdraw.errMaxBills': 'Lagpas sa {max}-papel na limit ({bills} papel). Lumipat sa Karaniwan o babaan ang halaga.',
      'withdraw.errDailyLeft': 'Lagpas sa natitirang arawang ATM withdrawal limit ({left}).',
      'withdraw.errInsufficient': 'Hindi sapat ang magagamit na balanse para sa withdrawal na ito.',
      'withdraw.confirmTitle': 'Kumpirmahin ang Withdrawal',
      'withdraw.feeDiscTitle': 'Pahayag sa BSP Acquirer Fee',
      'withdraw.feeDiscCopy': 'On-Us na transaksyon sa Quantum Bank ATM — ₱0.00 ang acquirer fee.',
      'withdraw.totalDebit': 'Kabuuang Ibawas',
      'withdraw.proceed': 'Ituloy ang Withdrawal',
      'cam.title': 'Mag-deposit ng Pera',
      'cam.reminder': 'Maglagay ng patag na ₱100, ₱500, o ₱1,000 na papel (max 100 papel). Alisin ang clip o staple. Hindi nagsusukli ang makina — ilagay ang eksaktong halaga.',
      'cam.destAcct': 'Paglalagyan na Account',
      'cam.addNotes': 'Maglagay ng Perang Papel sa Cash Bin',
      'cam.bills1000': '₱1,000 na Papel',
      'cam.bills500': '₱500 na Papel',
      'cam.bills100': '₱100 na Papel',
      'cam.billsInBin': 'Mga Papel sa Bin',
      'cam.billsInBinVal': '{count} / {max} papel',
      'cam.estimatedTotal': 'Tinatayang Kabuuan',
      'cam.dailyLeft': 'Natitirang Arawang Deposit Limit',
      'cam.quickBundles': 'Mabilisang Halaga',
      'cam.clearBin': 'Linisin ang Bin',
      'cam.closeCount': 'Isara at Bilangin ang Papel',
      'cam.errMaxBills': 'Maximum na {max} papel lamang bawat deposit.',
      'cam.errDailyLeft': 'Lagpas sa natitirang arawang deposit limit ({left}).',
      'cam.countingTitle': 'Binibilang at sinusuri ang mga papel...',
      'cam.countingSub': 'Maghintay habang sinusuri ng makina ang bawat perang papel.',
      'cam.verifyTitle': 'Buod ng Naberipikang Cash Deposit',
      'cam.totalVerified': 'Kabuuang Naberipikang Papel',
      'cam.billCount': '{count} papel',
      'cam.totalDepositTo': 'Kabuuang Deposit sa',
      'cam.returnCancel': 'Ibalik ang Pera / Kanselahin',
      'cam.addCash': 'Magdagdag ng Pera',
      'cam.confirmDeposit': 'Kumpirmahin ang Deposit',
      'cam.toastReturned': 'Ibinalik ang pera mula sa deposit bin.',
      'transfer.title': 'Magpadala ng Pera',
      'transfer.subtitle': 'Quantum Internal (₱0 bayad, agaran), InstaPay (24/7 real-time, max ₱50,000), o PESONet (10 AM / 1 PM / 4 PM PHT).',
      'transfer.searchPlaceholder': 'Maghanap ng Quantum Bank, bangko o e-wallet...',
      'transfer.filterAll': 'Lahat (16)',
      'transfer.filterBanks': 'Mga Bangko',
      'transfer.filterEwallets': 'Mga E-Wallet',
      'transfer.noMatch': 'Walang katugmang bangko o e-wallet.',
      'transfer.fromAcct': 'Mula sa Account',
      'transfer.paymentRail': 'Paraan ng Pagpapadala',
      'transfer.pillOnUs': 'On-Us Agaran',
      'transfer.metaInternal': 'Bayad ₱0.00 · Limit ₱500,000 · Agarang on-us credit',
      'transfer.metaInstapay': 'Bayad ₱15.00 · Limit ₱50,000',
      'transfer.pillBatch': 'Batch',
      'transfer.metaPesonet': 'Bayad ₱0.00 · 10A/1P/4P PHT',
      'transfer.recipientAcct': 'Account ng Tatanggap',
      'transfer.recipientName': 'Pangalan ng Tatanggap',
      'transfer.amountLabel': 'Halaga (PHP)',
      'transfer.refNote': 'Tala / Sanggunian',
      'transfer.optionalPlaceholder': 'Opsyonal',
      'transfer.reviewBtn': 'Suriin at Ituloy',
      'transfer.digitsPlaceholder': '{n} na digit',
      'transfer.digitsRangePlaceholder': '{min}–{max} na digit',
      'transfer.errDigits': 'Ang {inst} ay nangangailangan ng {len} na digit.',
      'transfer.errSameAcct': 'Hindi maaaring magkapareho ang pinagmulan at tatanggap na account.',
      'transfer.errRecName': 'Ilagay ang pangalan ng tatanggap.',
      'transfer.errAmount': 'Maglagay ng wastong halaga sa PHP.',
      'transfer.errLimit': 'Lagpas sa {rail} limit bawat transaksyon ({limit}).',
      'transfer.errInsufficient': 'Hindi sapat ang balanse (kailangan ng {need}).',
      'transfer.confirmTitle': 'Kumpirmahin ang Pagpapadala',
      'transfer.railInstant': 'Agaran',
      'transfer.railRealTime': 'Real-Time',
      'transfer.railBatch': 'Batch',
      'transfer.settleInternal': 'Agarang on-us credit',
      'transfer.settleInstapay': '24/7 Real-Time (<20 segundo)',
      'transfer.settlePesonet': 'Batch sa banking days: 10:00 AM / 1:00 PM / 4:00 PM PHT',
      'transfer.payeeTitleInternal': 'Beripikasyon ng Quantum Bank Account',
      'transfer.payeeTitleExternal': 'Beripikasyon ng Tatanggap (PNPI / InstaPay Mar 1, 2027)',
      'transfer.payeeChecking': 'Sinusuri ang {inst} account ng tatanggap...',
      'transfer.payeeVerifiedInternal': 'Naberipika ang Quantum Bank account ({acct}).',
      'transfer.payeeFormatInternal': 'Naberipika ang format ng Quantum Bank account sa Quantum Internal.',
      'transfer.payeeFormatExternal': 'Naberipika ang format ng {inst} gamit ang {rail}.',
      'transfer.lblFrom': 'Mula sa Account',
      'transfer.lblInstitution': 'Tatanggap na Institusyon',
      'transfer.lblRecNum': 'Numero ng Tatanggap',
      'transfer.lblRecName': 'Pangalan ng Tatanggap',
      'transfer.lblAmount': 'Halagang Ipapadala',
      'transfer.lblFee': 'Bayad sa Daluyan',
      'transfer.lblSettlement': 'Oras ng Pag-credit',
      'transfer.lblTotal': 'Kabuuang Ibawas',
      'transfer.authorizeBtn': 'Aprubahan ang Pagpapadala',
      'bills.title': 'Magbayad ng Bills',
      'bills.subtitle': 'Kuryente, tubig, telekomunikasyon, at ahensya ng gobyerno.',
      'bills.searchPlaceholder': 'Maghanap ng Meralco, PLDT, SSS, Pag-IBIG...',
      'bills.filterAll': 'Lahat (9)',
      'bills.filterUtilities': 'Mga Utility',
      'bills.filterTelecom': 'Telecom',
      'bills.filterGov': 'Gobyerno',
      'bills.noMatch': 'Walang katugmang biller.',
      'bills.catUtilities': 'Utility',
      'bills.catTelecom': 'Telecom',
      'bills.catGovernment': 'Gobyerno',
      'bills.note24h': 'Maipo-post sa loob ng 24 oras',
      'bills.noteNextDay': 'Maipo-post sa susunod na banking day',
      'bills.noteRealtime': 'Agarang pag-post (real-time)',
      'bills.noteRealtimePrn': 'Agarang pag-post ng PRN · ₱10 bayad',
      'bills.note2DaysFee5': 'Maipo-post sa 2 banking days · ₱5 bayad',
      'bills.payFrom': 'Magbayad Mula sa Account',
      'bills.memberName': 'Pangalan ng Account / Miyembro',
      'bills.amountLabel': 'Halaga (PHP)',
      'bills.convFee': 'Convenience Fee',
      'bills.reviewBtn': 'Suriin ang Bayad sa Bill',
      'bills.errRefDigits': 'Ang {biller} ay nangangailangan ng {len} na digit.',
      'bills.errRefChars': 'Ang {biller} ay nangangailangan ng {len} na karakter.',
      'bills.errSub': 'Ilagay ang pangalan ng account o miyembro.',
      'bills.errAmount': 'Maglagay ng wastong halaga ng bill sa PHP.',
      'bills.errInsufficient': 'Hindi sapat ang balanse (kailangan ng {need}).',
      'bills.confirmTitle': 'Kumpirmahin ang Bayad sa Bill',
      'bills.lblBiller': 'Biller',
      'bills.lblRef': 'Sanggunian',
      'bills.lblMember': 'Miyembro / May-ari ng Account',
      'bills.lblSource': 'Pinagmulang Account',
      'bills.lblAmount': 'Halaga ng Bill',
      'bills.lblFee': 'Convenience Fee',
      'bills.lblTotal': 'Kabuuang Ibawas',
      'bills.payNowBtn': 'Magbayad Ngayon',
      'balance.title': 'Pagsusuri ng Balanse',
      'balance.subtitle': 'Magagamit at kabuuang PHP balanse sa iyong mga Quantum Bank account.',
      'balance.available': 'Magagamit na Balanse',
      'balance.ledger': 'Kabuuang Balanse',
      'balance.atmLimitLeft': 'Natitirang ATM Limit',
      'balance.instapayLimitLeft': 'Natitirang InstaPay Limit',
      'balance.statusActive': 'Aktibo',
      'balance.ecoNote': 'Walang nakaimprentang resibo para sa pagsusuri ng balanse maliban kung hiniling.',
      'balance.requestSlip': 'Humingi ng Resibo ng Balanse',
      'history.title': 'Kasaysayan ng Transaksyon',
      'history.subtitle': 'Pumili ng transaksyon upang makita ang buod ng resibo.',
      'history.filterAll': 'Lahat',
      'history.filterWithdraw': 'Withdraw',
      'history.filterDeposit': 'Deposit',
      'history.filterTransfer': 'Padala',
      'history.filterBills': 'Bills',
      'history.allAccounts': 'Lahat ng Account',
      'history.sortNewest': 'Pinakabago Muna',
      'history.sortOldest': 'Pinakaluma Muna',
      'history.sortHighest': 'Pinakamataas na Halaga',
      'history.sortLowest': 'Pinakamababang Halaga',
      'history.searchPlaceholder': 'Maghanap ng ref, bangko, biller...',
      'history.colDate': 'Petsa at Oras',
      'history.colRef': 'Reference ID',
      'history.colDesc': 'Detalye',
      'history.colType': 'Uri',
      'history.colAmount': 'Halaga',
      'history.colBalAfter': 'Balanse Pagkatapos',
      'history.colSummary': 'Buod',
      'history.viewBtn': 'Tingnan',
      'history.empty': 'Walang nakitang katugmang transaksyon.',
      'history.typeWithdraw': 'WITHDRAW',
      'history.typeDeposit': 'DEPOSIT',
      'history.typeTransfer': 'PADALA',
      'history.typeBill': 'BILL',
      'changePin.title': 'Palitan ang PIN',
      'changePin.subtitle': 'Ilagay ang kasalukuyang PIN at pumili ng bagong 4-digit PIN gamit ang pisikal na keypad.',
      'changePin.current': 'Kasalukuyang 4-Digit PIN',
      'changePin.next': 'Bagong 4-Digit PIN',
      'changePin.confirm': 'Kumpirmahin ang Bagong PIN',
      'changePin.submit': 'I-save ang Bagong PIN',
      'changePin.updating': 'Pinapalitan ang iyong PIN...',
      'changePin.success': 'Matagumpay na napalitan ang iyong PIN.',
      'changePin.ariaDigits': '{count} sa 4 na digit ang nailagay',
      'changePin.errIncomplete': 'Kumpletuhin ang tatlong 4-digit PIN fields.',
      'changePin.errCurrent': 'Mali ang kasalukuyang PIN.',
      'changePin.errSame': 'Dapat iba ang bagong PIN sa kasalukuyang PIN.',
      'changePin.errMismatch': 'Hindi magkatugma ang bagong PIN at kumpirmasyon.',
      'changePin.errInUse': 'Hindi magagamit ang PIN na iyan. Pumili ng ibang 4-digit PIN.',
      'hw.procDefault': 'Pinoproseso ang iyong transaksyon...',
      'hw.procDeposit': 'Ikinikredito ang iyong cash deposit...',
      'hw.procTransfer': 'Pinoproseso ang pagpapadala...',
      'hw.procBill': 'Pinoproseso ang bayad sa bill...',
      'hw.pleaseWait': 'Maghintay sandali.',
      'hw.rcptTitle': 'Gusto mo ba ng nakaimprentang resibo?',
      'hw.rcptTimer': 'Awtomatikong pipiliin ang HINDI sa loob ng {secs}s',
      'hw.takeCardTitle': 'PAKIKUHA ANG IYONG CARD',
      'hw.takeCardBeforeCash': 'Kunin muna ang iyong card bago ilabas ang pera.',
      'hw.takeCardExit': 'Pakikuha ang iyong card upang tapusin ang transaksyon.',
      'hw.takeCardUrgent': 'Pakikuha agad ang iyong card — may babala na!',
      'hw.cardPrompt': 'Pindutin kahit saan sa screen kapag nakuha mo na ang iyong card.',
      'hw.cardRetainedTitle': 'Kinupkop ang card para sa iyong seguridad',
      'hw.cardRetainedSub': 'Kinansela at ibinalik ang withdrawal. Tumawag sa (02) 8888-7200 o bumisita sa branch ng Quantum Bank.',
      'hw.dispensingTitle': 'Inilalabas ang pera...',
      'hw.dispensingBillSingle': '{text} (1 papel)',
      'hw.dispensingBills': '{text} ({bills} papel)',
      'hw.takeCashTitle': 'PAKIKUHA ANG IYONG PERA',
      'hw.takeCashUrgent': 'Pakikuha agad ang iyong pera bago ito bawiin!',
      'hw.takeCashBtn': 'Kunin ang Pera',
      'hw.cashRetractedTitle': 'Ibinalik sa safe ng makina ang hindi nakuhang pera para sa iyong proteksyon',
      'hw.cashRetractedSub': 'Naitala ang Reference {ref}. Tumawag sa (02) 8888-7200 para sa beripikasyon.',
      'hw.printingTitle': 'Iniimprenta ang resibo...',
      'hw.slipTitle': 'Naimprenta na ang Resibo',
      'hw.slipSub': 'Naimprenta na ang thermal slip sa terminal.',
      'hw.slipHistoryTitle': 'Buod ng Resibo ng Transaksyon',
      'hw.slipHistorySub': 'Buod ng resibo mula sa talaan ng transaksyon.',
      'hw.slipBackHistory': 'Bumalik sa Kasaysayan',
      'hw.slipHotline1': '24-HR HOTLINE: (02) 8888-7200',
      'hw.slipHotline2': 'SALAMAT SA PAGTITIWALA SA AMIN',
      'slip.date': 'PETSA',
      'slip.time': 'ORAS',
      'slip.location': 'LOKASYON',
      'slip.tid': 'TERMINAL ID',
      'slip.receiptNo': 'RESIBO BLG.',
      'slip.cardNo': 'CARD BLG.',
      'slip.txnType': 'URI NG TXN',
      'slip.rail': 'DALUYAN',
      'slip.details': 'DETALYE',
      'slip.amount': 'HALAGA',
      'slip.fee': 'BAYAD',
      'slip.availBal': 'BALANSE',
      'hw.anotherTitle': 'Gusto mo pa ba ng isa pang transaksyon?',
      'hw.anotherSub': 'Piliin ang OO upang bumalik sa Pangunahing Menu, o HINDI upang kunin ang card.',
      'hw.farewellTitle': 'Salamat sa pagbabangko sa Quantum Bank.',
      'idle.title': 'Kailangan mo pa ba ng dagdag na oras?',
      'idle.sub': 'Awtomatikong matatapos ang iyong sesyon at ibabalik ang iyong card.',
      'idle.no': 'HINDI, IBALIK ANG CARD',
      'idle.yes': 'OO, MAGPATULOY'
    }
  };

  // Seed state & data service (localStorage or SQL Server REST adapter)
  function buildUserRecord(profile, idx) {
    const sav = profile.savings;
    const chk = profile.checking;
    const uid = String(idx + 1);
    const w1 = sav.dailyWithdrawn || 2000;
    const t1 = sav.dailyTransferred || 5000;
    const d1 = chk.dailyDeposited || 3000;

    let sb = sav.balance;
    let cb = chk.balance;
    const savDebit = (amt, fee = 0) => {
      const after = sb;
      const before = round2(after + amt + fee);
      sb = before;
      return { before, after, total: round2(amt + fee) };
    };
    const savCredit = (amt) => {
      const after = sb;
      const before = round2(after - amt);
      sb = before;
      return { before, after, total: amt };
    };
    const chkCredit = (amt) => {
      const after = cb;
      const before = round2(after - amt);
      cb = before;
      return { before, after, total: amt };
    };
    const chkDebit = (amt, fee = 0) => {
      const after = cb;
      const before = round2(after + amt + fee);
      cb = before;
      return { before, after, total: round2(amt + fee) };
    };

    const s1 = savDebit(w1);
    const s2 = savDebit(t1, 15);
    const s3 = savDebit(4862.50);
    const c1 = chkCredit(d1);
    const s4 = savDebit(3500, 15);
    const s5 = savDebit(2099);
    const s6 = savDebit(18000);
    const s7 = savCredit(45000);
    const c2 = chkDebit(1640, 10);
    const s8 = savDebit(8000);
    const s9 = savDebit(742);
    const c3 = chkDebit(6200, 15);
    const s10 = savDebit(1499);
    const s11 = savDebit(2500, 15);

    const ref = (date, seq) => `QB-${date}-${uid}${seq}`;

    return {
      pin: profile.pin,
      customer: {
        userId: profile.userId,
        fullName: profile.fullName,
        cardMasked: profile.cardMasked
      },
      accounts: [
        {
          accountId: sav.id,
          type: 'Savings',
          label: 'Quantum Peso Savings',
          shortLabel: 'Savings',
          accountNumber: sav.number,
          balance: sav.balance,
          holdAmount: 0,
          dailyWithdrawn: sav.dailyWithdrawn,
          dailyDeposited: sav.dailyDeposited,
          dailyTransferred: sav.dailyTransferred,
          status: 'Active'
        },
        {
          accountId: chk.id,
          type: 'Checking',
          label: 'Quantum Prime Checking',
          shortLabel: 'Checking',
          accountNumber: chk.number,
          balance: chk.balance,
          holdAmount: 0,
          dailyWithdrawn: chk.dailyWithdrawn,
          dailyDeposited: chk.dailyDeposited,
          dailyTransferred: chk.dailyTransferred,
          status: 'Active'
        }
      ],
      transactions: [
        { id: `TX-${uid}014`, referenceId: ref('20261222', '90481'), accountId: sav.id, type: 'withdraw', direction: 'debit', amount: w1, fee: 0, totalAmount: s1.total, balanceBefore: s1.before, balanceAfter: s1.after, title: 'CASH WITHDRAWAL', channel: `TID ${CONFIG.TERMINAL_ID} · ${CONFIG.LOCATION}`, rail: 'ON-US', counterparty: `${Math.floor(w1 / 1000)} × ₱1,000`, status: 'APPROVED', timestamp: '2026-12-22T17:42:10+08:00' },
        { id: `TX-${uid}013`, referenceId: ref('20261222', '88310'), accountId: sav.id, type: 'transfer', direction: 'debit', amount: t1, fee: 15, totalAmount: s2.total, balanceBefore: s2.before, balanceAfter: s2.after, title: 'INSTAPAY TO BPI', channel: 'INSTAPAY 24/7', rail: 'InstaPay', counterparty: profile.contacts[0], status: 'APPROVED', timestamp: '2026-12-22T11:18:45+08:00' },
        { id: `TX-${uid}012`, referenceId: ref('20261221', '77152'), accountId: sav.id, type: 'bill', direction: 'debit', amount: 4862.50, fee: 0, totalAmount: s3.total, balanceBefore: s3.before, balanceAfter: s3.after, title: 'BILLS — MERALCO', channel: `CAN ••••${profile.bills.meralco.slice(-4)}`, rail: 'Bills Hub', counterparty: `Meralco (${profile.bills.meralco})`, status: 'APPROVED', timestamp: '2026-12-21T19:05:22+08:00' },
        { id: `TX-${uid}011`, referenceId: ref('20261220', '65421'), accountId: chk.id, type: 'deposit', direction: 'credit', amount: d1, fee: 0, totalAmount: c1.total, balanceBefore: c1.before, balanceAfter: c1.after, title: 'CASH DEPOSIT', channel: `TID ${CONFIG.TERMINAL_ID} · ${CONFIG.LOCATION}`, rail: 'ATM DEPOSIT', counterparty: `${Math.floor(d1 / 1000)} × ₱1,000`, status: 'APPROVED', timestamp: '2026-12-20T15:30:04+08:00' },
        { id: `TX-${uid}010`, referenceId: ref('20261219', '61204'), accountId: sav.id, type: 'transfer', direction: 'debit', amount: 3500, fee: 15, totalAmount: s4.total, balanceBefore: s4.before, balanceAfter: s4.after, title: 'INSTAPAY TO GCASH', channel: 'INSTAPAY 24/7', rail: 'InstaPay', counterparty: profile.contacts[1], status: 'APPROVED', timestamp: '2026-12-19T14:11:33+08:00' },
        { id: `TX-${uid}009`, referenceId: ref('20261218', '54890'), accountId: sav.id, type: 'bill', direction: 'debit', amount: 2099, fee: 0, totalAmount: s5.total, balanceBefore: s5.before, balanceAfter: s5.after, title: 'BILLS — PLDT', channel: 'PLDT HOME FIBR', rail: 'Bills Hub', counterparty: `PLDT (${profile.bills.pldt})`, status: 'APPROVED', timestamp: '2026-12-18T10:25:18+08:00' },
        { id: `TX-${uid}008`, referenceId: ref('20261216', '49012'), accountId: sav.id, type: 'transfer', direction: 'debit', amount: 18000, fee: 0, totalAmount: s6.total, balanceBefore: s6.before, balanceAfter: s6.after, title: 'PESONET TO METROBANK', channel: 'PESONET 10A/1P/4P', rail: 'PESONet', counterparty: profile.contacts[2], status: 'SETTLED', timestamp: '2026-12-16T09:44:00+08:00' },
        { id: `TX-${uid}007`, referenceId: ref('20261215', '41876'), accountId: sav.id, type: 'deposit', direction: 'credit', amount: 45000, fee: 0, totalAmount: s7.total, balanceBefore: s7.before, balanceAfter: s7.after, title: 'PESONET PAYROLL CREDIT', channel: 'INBOUND BATCH', rail: 'PESONet', counterparty: 'Quantum Enterprise Payroll', status: 'APPROVED', timestamp: '2026-12-15T08:02:11+08:00' },
        { id: `TX-${uid}006`, referenceId: ref('20261214', '38120'), accountId: chk.id, type: 'bill', direction: 'debit', amount: 1640, fee: 10, totalAmount: c2.total, balanceBefore: c2.before, balanceAfter: c2.after, title: 'BILLS — SSS PRN', channel: 'SSS CONTRIBUTION', rail: 'Bills Hub', counterparty: `SSS (${profile.bills.sss})`, status: 'APPROVED', timestamp: '2026-12-14T13:19:50+08:00' },
        { id: `TX-${uid}005`, referenceId: ref('20261212', '30294'), accountId: sav.id, type: 'withdraw', direction: 'debit', amount: 8000, fee: 0, totalAmount: s8.total, balanceBefore: s8.before, balanceAfter: s8.after, title: 'CASH WITHDRAWAL', channel: 'AYALA AVE ATM', rail: 'ON-US', counterparty: '8 × ₱1,000', status: 'APPROVED', timestamp: '2026-12-12T18:54:09+08:00' },
        { id: `TX-${uid}004`, referenceId: ref('20261210', '27103'), accountId: sav.id, type: 'bill', direction: 'debit', amount: 742, fee: 0, totalAmount: s9.total, balanceBefore: s9.before, balanceAfter: s9.after, title: 'BILLS — MAYNILAD', channel: 'WATER UTILITY', rail: 'Bills Hub', counterparty: `Maynilad (${profile.bills.maynilad})`, status: 'APPROVED', timestamp: '2026-12-10T11:36:27+08:00' },
        { id: `TX-${uid}003`, referenceId: ref('20261208', '22195'), accountId: chk.id, type: 'transfer', direction: 'debit', amount: 6200, fee: 15, totalAmount: c3.total, balanceBefore: c3.before, balanceAfter: c3.after, title: 'INSTAPAY TO BDO', channel: 'INSTAPAY 24/7', rail: 'InstaPay', counterparty: profile.contacts[3], status: 'APPROVED', timestamp: '2026-12-08T16:08:40+08:00' },
        { id: `TX-${uid}002`, referenceId: ref('20261205', '18442'), accountId: sav.id, type: 'bill', direction: 'debit', amount: 1499, fee: 0, totalAmount: s10.total, balanceBefore: s10.before, balanceAfter: s10.after, title: 'BILLS — GLOBE TELECOM', channel: 'GLOBE POSTPAID', rail: 'Bills Hub', counterparty: `Globe (${profile.bills.globe})`, status: 'APPROVED', timestamp: '2026-12-05T12:14:02+08:00' },
        { id: `TX-${uid}001`, referenceId: ref('20261202', '11987'), accountId: sav.id, type: 'transfer', direction: 'debit', amount: 2500, fee: 15, totalAmount: s11.total, balanceBefore: s11.before, balanceAfter: s11.after, title: 'INSTAPAY TO MAYA', channel: 'INSTAPAY 24/7', rail: 'InstaPay', counterparty: profile.contacts[4], status: 'APPROVED', timestamp: '2026-12-02T09:20:55+08:00' }
      ]
    };
  }

  function createSeedState() {
    const users = {};
    USER_PROFILES.forEach((profile, idx) => {
      users[profile.userId] = buildUserRecord(profile, idx);
    });
    return {
      version: 3,
      auth: {
        failedAttempts: 0,
        blocked: false
      },
      activeUserId: USER_PROFILES[0].userId,
      users
    };
  }

  function getActiveUser(db) {
    return (db.users && db.users[db.activeUserId]) || (db.users && db.users[USER_PROFILES[0].userId]);
  }

  class LocalStorageAdapter {
    constructor(key) { this.key = key; }
    _read() {
      try {
        const raw = window.localStorage.getItem(this.key);
        if (!raw) { const s = createSeedState(); this._write(s); return s; }
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.version !== 3 || !parsed.users || !parsed.users[USER_PROFILES[0].userId]) {
          const s = createSeedState(); this._write(s); return s;
        }
        let patched = false;
        USER_PROFILES.forEach((p) => {
          if (parsed.users[p.userId] && !parsed.users[p.userId].pin) {
            parsed.users[p.userId].pin = p.pin;
            patched = true;
          }
        });
        if (patched) this._write(parsed);
        return parsed;
      } catch (_e) { return createSeedState(); }
    }
    _write(data) { try { window.localStorage.setItem(this.key, JSON.stringify(data)); } catch (_e) {} }
    async getState() { return this._read(); }
    async saveState(next) { this._write(next); return next; }
  }

  // REST adapter for future SQL Server backend
  class SqlServerHttpAdapter {
    constructor(baseUrl) { this.baseUrl = baseUrl; }
    async request(path, options = {}) {
      const res = await fetch(`${this.baseUrl}${path}`, {
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options
      });
      if (!res.ok) throw new Error(`SQL Server API error (${res.status})`);
      return res.json();
    }
  }

  class AccountRepository {
    constructor(adapter) { this.adapter = adapter; }
    async getCustomer() { return getActiveUser(await this.adapter.getState()).customer; }
    async listAccounts() { return getActiveUser(await this.adapter.getState()).accounts; }
  }

  class AuthRepository {
    constructor(adapter) { this.adapter = adapter; }
    async getStatus() { return { ...(await this.adapter.getState()).auth }; }
    async verifyPin(pin) {
      const db = await this.adapter.getState();
      if (db.auth.blocked) return { ok: false, blocked: true, remaining: 0 };
      const matched = Object.values(db.users).find((u) => u.pin === pin);
      if (matched) {
        db.activeUserId = matched.customer.userId;
        db.auth.failedAttempts = 0;
        db.auth.blocked = false;
        await this.adapter.saveState(db);
        return { ok: true, customer: matched.customer, accounts: matched.accounts };
      }
      db.auth.failedAttempts += 1;
      const remaining = Math.max(0, CONFIG.MAX_PIN_ATTEMPTS - db.auth.failedAttempts);
      if (remaining === 0) db.auth.blocked = true;
      await this.adapter.saveState(db);
      return { ok: false, blocked: db.auth.blocked, remaining };
    }
    async validatePinChange({ currentPin, newPin, confirmPin }) {
      const db = await this.adapter.getState();
      const user = getActiveUser(db);
      if (!/^\d{4}$/.test(currentPin)) return { ok: false, field: 'current', code: 'incomplete' };
      if (!/^\d{4}$/.test(newPin)) return { ok: false, field: 'next', code: 'incomplete' };
      if (!/^\d{4}$/.test(confirmPin)) return { ok: false, field: 'confirm', code: 'incomplete' };
      if (currentPin !== user.pin) return { ok: false, field: 'current', code: 'wrongCurrent' };
      if (newPin === user.pin) return { ok: false, field: 'next', code: 'samePin' };
      if (newPin !== confirmPin) return { ok: false, field: 'confirm', code: 'mismatch' };
      const taken = Object.values(db.users).some((u) => u.customer.userId !== user.customer.userId && u.pin === newPin);
      if (taken) return { ok: false, field: 'next', code: 'inUse' };
      return { ok: true };
    }
    async commitPinChange(newPin) {
      const db = await this.adapter.getState();
      const user = getActiveUser(db);
      user.pin = newPin;
      await this.adapter.saveState(db);
      return true;
    }
    async resetBlock() {
      const db = await this.adapter.getState();
      db.auth.failedAttempts = 0;
      db.auth.blocked = false;
      await this.adapter.saveState(db);
      return { ...db.auth };
    }
  }

  class TransactionRepository {
    constructor(adapter) { this.adapter = adapter; }
    async list({ accountId = 'all', type = 'all', search = '', sort = 'date_desc' } = {}) {
      const user = getActiveUser(await this.adapter.getState());
      const q = search.trim().toLowerCase();
      const items = user.transactions.filter((tx) => {
        if (accountId !== 'all' && tx.accountId !== accountId) return false;
        if (type !== 'all' && tx.type !== type) return false;
        if (q && ![tx.referenceId, tx.title, tx.channel, tx.counterparty, tx.rail].filter(Boolean).join(' ').toLowerCase().includes(q)) return false;
        return true;
      });
      return items.slice().sort((a, b) => {
        if (sort === 'date_asc') return new Date(a.timestamp) - new Date(b.timestamp);
        if (sort === 'amount_desc') return b.amount - a.amount;
        if (sort === 'amount_asc') return a.amount - b.amount;
        return new Date(b.timestamp) - new Date(a.timestamp);
      });
    }
    async findByRef(refId) {
      const user = getActiveUser(await this.adapter.getState());
      return user.transactions.find((t) => t.referenceId === refId) || null;
    }
  }

  class BankingService {
    constructor() {
      this.adapter = CONFIG.DATA_MODE === 'sqlServerApi'
        ? new SqlServerHttpAdapter(CONFIG.API_BASE_URL)
        : new LocalStorageAdapter(CONFIG.STORAGE_KEY);
      this.accounts = new AccountRepository(this.adapter);
      this.auth = new AuthRepository(this.adapter);
      this.transactions = new TransactionRepository(this.adapter);
    }

    _refId() {
      const d = new Date();
      const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      return `QB-${ymd}-${Math.floor(100000 + Math.random() * 900000)}`;
    }

    computeBillPlan(amount, mix = 'standard') {
      if (!amount || amount < 100 || amount % 100 !== 0) return { bills: 0, text: '—', breakdown: [] };
      const denoms = mix === 'small' ? [500, 100] : [1000, 500, 100];
      let rem = Math.floor(amount);
      const breakdown = [];
      let totalBills = 0;
      for (const d of denoms) {
        const c = Math.floor(rem / d);
        if (c > 0) {
          breakdown.push({ denom: d, count: c });
          totalBills += c;
          rem -= c * d;
        }
      }
      const text = breakdown.map((b) => `${b.count} × ₱${b.denom.toLocaleString('en-PH')}`).join(' + ');
      return { bills: totalBills, text, breakdown };
    }

    async commitWithdrawal({ accountId, amount, fee, mix }) {
      const db = await this.adapter.getState();
      const user = getActiveUser(db);
      const acct = user.accounts.find((a) => a.accountId === accountId);
      const plan = this.computeBillPlan(amount, mix);
      const totalDebit = round2(amount + fee);
      if (!acct) throw new Error('Account not found.');
      if (plan.bills > CONFIG.LIMITS.WITHDRAW_MAX_BILLS) throw new Error(`Exceeds ${CONFIG.LIMITS.WITHDRAW_MAX_BILLS}-bill dispenser limit (${plan.bills} bills).`);
      if (totalDebit > acct.balance) throw new Error('Insufficient available balance.');

      const before = acct.balance;
      const after = round2(before - totalDebit);
      acct.balance = after;
      acct.dailyWithdrawn = round2(acct.dailyWithdrawn + amount);

      const tx = {
        id: `TX-${Date.now()}`,
        referenceId: this._refId(),
        accountId: acct.accountId,
        type: 'withdraw',
        direction: 'debit',
        amount,
        fee,
        totalAmount: totalDebit,
        balanceBefore: before,
        balanceAfter: after,
        title: 'CASH WITHDRAWAL',
        channel: `TID ${CONFIG.TERMINAL_ID} · ${CONFIG.LOCATION}`,
        rail: fee > 0 ? 'OFF-US BANCNET' : 'ON-US',
        counterparty: `${plan.text} (${plan.bills} bills)`,
        billCount: plan.bills,
        billText: plan.text,
        status: 'APPROVED',
        timestamp: new Date().toISOString()
      };
      user.transactions.unshift(tx);
      await this.adapter.saveState(db);
      return tx;
    }

    async reverseWithdrawalForRetainedCard(referenceId) {
      const db = await this.adapter.getState();
      const user = getActiveUser(db);
      const tx = user.transactions.find((t) => t.referenceId === referenceId);
      if (!tx || tx.status === 'REVERSED') return;
      const acct = user.accounts.find((a) => a.accountId === tx.accountId);
      if (acct) {
        acct.balance = round2(acct.balance + tx.totalAmount);
        acct.dailyWithdrawn = Math.max(0, round2(acct.dailyWithdrawn - tx.amount));
      }
      tx.status = 'REVERSED (CARD RETAINED)';
      tx.balanceAfter = acct ? acct.balance : tx.balanceBefore;
      await this.adapter.saveState(db);
    }

    async markCashRetracted(referenceId) {
      const db = await this.adapter.getState();
      const user = getActiveUser(db);
      const tx = user.transactions.find((t) => t.referenceId === referenceId);
      if (!tx) return;
      tx.status = 'CASH RETRACTED (PENDING RECON)';
      await this.adapter.saveState(db);
    }

    async commitDeposit({ accountId, counts }) {
      const db = await this.adapter.getState();
      const user = getActiveUser(db);
      const acct = user.accounts.find((a) => a.accountId === accountId);
      const amount = counts[1000] * 1000 + counts[500] * 500 + counts[100] * 100;
      const totalBills = counts[1000] + counts[500] + counts[100];
      if (!acct || amount <= 0) throw new Error('Insert valid PHP bills.');
      if (totalBills > CONFIG.LIMITS.CAM_MAX_BILLS) throw new Error(`Max ${CONFIG.LIMITS.CAM_MAX_BILLS} bills per deposit.`);
      if (acct.dailyDeposited + amount > CONFIG.LIMITS.DEPOSIT_DAILY_MAX) throw new Error('Exceeds daily cash deposit limit.');

      const parts = [1000, 500, 100].filter((d) => counts[d] > 0).map((d) => `${counts[d]} × ₱${d.toLocaleString('en-PH')}`);
      const before = acct.balance;
      const after = round2(before + amount);
      acct.balance = after;
      acct.dailyDeposited = round2(acct.dailyDeposited + amount);

      const tx = {
        id: `TX-${Date.now()}`,
        referenceId: this._refId(),
        accountId: acct.accountId,
        type: 'deposit',
        direction: 'credit',
        amount,
        fee: 0,
        totalAmount: amount,
        balanceBefore: before,
        balanceAfter: after,
        title: 'CASH DEPOSIT',
        channel: `TID ${CONFIG.TERMINAL_ID} · ${CONFIG.LOCATION}`,
        rail: 'ATM DEPOSIT',
        counterparty: `${parts.join(' + ')} (${totalBills} bills)`,
        status: 'APPROVED',
        timestamp: new Date().toISOString()
      };
      user.transactions.unshift(tx);
      await this.adapter.saveState(db);
      return tx;
    }

    _findInternalAccount(db, digits) {
      const clean = String(digits || '').replace(/\D/g, '');
      for (const user of Object.values(db.users || {})) {
        const account = (user.accounts || []).find((a) => a.accountNumber.replace(/\D/g, '') === clean);
        if (account) return { user, account };
      }
      return null;
    }

    async validatePayee({ institutionId, recipientAccount, recipientName, rail }) {
      const inst = PH_INSTITUTIONS.find((i) => i.id === institutionId);
      await new Promise((r) => window.setTimeout(r, 240));
      const maskName = (name) => name.trim().split(/\s+/).map((p) => (p.length <= 1 ? p : `${p[0]}${'*'.repeat(Math.min(4, p.length - 1))}`)).join(' ');

      if (rail === 'internal') {
        const db = await this.adapter.getState();
        const match = this._findInternalAccount(db, recipientAccount);
        if (match) {
          return {
            alias: `${maskName(match.user.customer.fullName)} (••••${recipientAccount.slice(-4)})`,
            descKey: 'transfer.payeeVerifiedInternal',
            descVars: { acct: match.account.label },
            resolvedName: match.user.customer.fullName
          };
        }
        return {
          alias: `${maskName(recipientName)} (••••${recipientAccount.slice(-4)})`,
          descKey: 'transfer.payeeFormatInternal',
          descVars: {}
        };
      }

      return {
        alias: `${maskName(recipientName)} (••••${recipientAccount.slice(-4)})`,
        descKey: 'transfer.payeeFormatExternal',
        descVars: { inst: inst.name, rail: CONFIG.RAILS[rail].name }
      };
    }

    async commitTransfer({ accountId, institutionId, rail, recipientAccount, recipientName, amount, note }) {
      const db = await this.adapter.getState();
      const user = getActiveUser(db);
      const acct = user.accounts.find((a) => a.accountId === accountId);
      const inst = PH_INSTITUTIONS.find((i) => i.id === institutionId);
      const railInfo = CONFIG.RAILS[rail];
      const total = round2(amount + railInfo.fee);
      if (total > acct.balance) throw new Error('Insufficient available balance.');

      const internalMatch = rail === 'internal' ? this._findInternalAccount(db, recipientAccount) : null;
      if (internalMatch && internalMatch.account.accountId === acct.accountId) {
        throw new Error('Source and recipient accounts cannot be the same.');
      }

      const before = acct.balance;
      const after = round2(before - total);
      acct.balance = after;
      if (rail === 'instapay') {
        acct.dailyTransferred = round2(acct.dailyTransferred + amount);
      }

      const refId = this._refId();
      const nowIso = new Date().toISOString();
      const recDisplayName = internalMatch ? internalMatch.user.customer.fullName : recipientName.trim();

      const tx = {
        id: `TX-${Date.now()}`,
        referenceId: refId,
        accountId: acct.accountId,
        type: 'transfer',
        direction: 'debit',
        amount,
        fee: railInfo.fee,
        totalAmount: total,
        balanceBefore: before,
        balanceAfter: after,
        title: rail === 'internal' ? 'QUANTUM INTERNAL TRANSFER' : `${railInfo.name.toUpperCase()} TO ${inst.short.toUpperCase()}`,
        channel: rail === 'internal' ? 'ON-US INSTANT' : rail === 'instapay' ? 'INSTAPAY 24/7' : 'PESONET 10A/1P/4P',
        rail: railInfo.name,
        counterparty: `${inst.short} ••••${recipientAccount.slice(-4)} · ${recDisplayName}`,
        note: note || undefined,
        status: rail === 'pesonet' ? 'BATCH SCHEDULED' : 'APPROVED',
        timestamp: nowIso
      };
      user.transactions.unshift(tx);

      // Credit matched Quantum Bank recipient account and record incoming transfer
      if (internalMatch) {
        const recAcct = internalMatch.account;
        const recBefore = recAcct.balance;
        const recAfter = round2(recBefore + amount);
        recAcct.balance = recAfter;
        internalMatch.user.transactions.unshift({
          id: `TX-${Date.now()}-IN`,
          referenceId: refId,
          accountId: recAcct.accountId,
          type: 'transfer',
          direction: 'credit',
          amount,
          fee: 0,
          totalAmount: amount,
          balanceBefore: recBefore,
          balanceAfter: recAfter,
          title: 'QUANTUM TRANSFER RECEIVED',
          channel: 'ON-US INSTANT',
          rail: railInfo.name,
          counterparty: `From ${user.customer.fullName} (••••${acct.accountNumber.slice(-4)})`,
          note: note || undefined,
          status: 'APPROVED',
          timestamp: nowIso
        });
      }

      await this.adapter.saveState(db);
      return tx;
    }

    async commitBill({ accountId, billerId, refNumber, subscriber, amount }) {
      const db = await this.adapter.getState();
      const user = getActiveUser(db);
      const acct = user.accounts.find((a) => a.accountId === accountId);
      const b = PH_BILLERS.find((x) => x.id === billerId);
      const total = round2(amount + b.fee);
      if (total > acct.balance) throw new Error('Insufficient available balance.');

      const before = acct.balance;
      const after = round2(before - total);
      acct.balance = after;

      const tx = {
        id: `TX-${Date.now()}`,
        referenceId: this._refId(),
        accountId: acct.accountId,
        type: 'bill',
        direction: 'debit',
        amount,
        fee: b.fee,
        totalAmount: total,
        balanceBefore: before,
        balanceAfter: after,
        title: `BILLS — ${b.name.toUpperCase()}`,
        channel: `${b.short.toUpperCase()} REF ••••${refNumber.slice(-4)}`,
        rail: 'Bills Hub',
        counterparty: `${b.name} (${refNumber}) · ${subscriber.trim()}`,
        status: 'APPROVED',
        timestamp: new Date().toISOString()
      };
      user.transactions.unshift(tx);
      await this.adapter.saveState(db);
      return tx;
    }

    async createBalanceSlip(accountId) {
      const accts = await this.accounts.listAccounts();
      const acct = accts.find((a) => a.accountId === accountId) || accts[0];
      return {
        referenceId: this._refId(),
        accountId: acct.accountId,
        type: 'balance',
        amount: acct.balance,
        fee: 0,
        totalAmount: acct.balance,
        balanceBefore: acct.balance,
        balanceAfter: acct.balance,
        title: 'BALANCE INQUIRY',
        rail: 'ON-US',
        counterparty: acct.label,
        status: 'COMPLETED',
        timestamp: new Date().toISOString()
      };
    }
  }

  // Formatters and Web Audio tones
  const round2 = (n) => Math.round(n * 100) / 100;
  const formatPHP = (n) => `₱${(Number(n) || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const maskAcct = (raw, masked) => (masked ? `••••-••••-${raw.replace(/[^0-9A-Za-z]/g, '').slice(-4)}` : raw);
  const maskPHP = (n, masked) => (masked ? '₱ ••••••' : formatPHP(n));
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function formatShortDate(d) {
    const months = MONTHS_SHORT[state.lang] || MONTHS_SHORT.en;
    const mon = months[d.getMonth()];
    const day = String(d.getDate()).padStart(2, '0');
    return `${mon} ${day}, ${d.getFullYear()}`;
  }

  function formatDateParts(iso) {
    const d = new Date(iso);
    const time12 = d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', hour12: true });
    return {
      date: d.toLocaleDateString('en-PH', { year: 'numeric', month: '2-digit', day: '2-digit' }),
      time: d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
      short: `${formatShortDate(d)}, ${time12}`
    };
  }

  const HardwareAudio = {
    ctx: null,
    _getCtx() {
      try {
        if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
          this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return this.ctx;
      } catch (_e) { return null; }
    },
    tone(freq, dur = 0.035, vol = 0.025, type = 'sine') {
      const ctx = this._getCtx();
      if (!ctx) return;
      try {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, ctx.currentTime);
        g.gain.setValueAtTime(vol, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + dur);
      } catch (_e) {}
    },
    eppBeep() { this.tone(620, 0.03, 0.024); },
    errorBeep() { this.tone(240, 0.11, 0.04, 'triangle'); },
    urgentBeep() { this.tone(920, 0.08, 0.045, 'square'); },
    billPulse() { this.tone(175, 0.024, 0.03, 'triangle'); }
  };

  // App state and timers
  const service = new BankingService();
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    screen: 'attract',
    authenticated: false,
    lang: 'en',
    privacyMasked: true,
    customer: null,
    accounts: [],
    activeAccountId: null,

    slideIdx: 0,
    slideTimer: null,
    pinInput: '',

    idleWatchTimer: null,
    idleModalOpen: false,
    idleModalSecs: CONFIG.IDLE_MODAL_SECS,
    idleModalInterval: null,

    wAmount: 0,
    wMix: 'standard',
    camCounts: { 1000: 0, 500: 0, 100: 0 },

    tCat: 'all',
    tSearch: '',
    tInstId: 'bdo',
    tRail: 'instapay',
    tDraft: null,
    bCat: 'all',
    bSearch: '',
    bId: 'meralco',
    bDraft: null,

    hType: 'all',
    hAcct: 'all',
    hSort: 'date_desc',
    hSearch: '',

    cpActive: 'current',
    cpValues: { current: '', next: '', confirm: '' },

    hw: {
      timers: [],
      intervals: [],
      flowKind: null,
      tx: null,
      wantsReceipt: false,
      returnTarget: 'menu',
      procKey: 'hw.procDefault',
      rcptSecs: CONFIG.RECEIPT_CHOICE_SECS,
      cardBeforeCash: false,
      cardUrgent: false,
      cashUrgent: false,
      farewellOpts: null
    }
  };

  function clearHwTimers() {
    state.hw.timers.forEach((id) => window.clearTimeout(id));
    state.hw.intervals.forEach((id) => window.clearInterval(id));
    state.hw.timers = [];
    state.hw.intervals = [];
  }

  function hwTimeout(fn, ms) {
    const id = window.setTimeout(fn, ms);
    state.hw.timers.push(id);
    return id;
  }

  function hwInterval(fn, ms) {
    const id = window.setInterval(fn, ms);
    state.hw.intervals.push(id);
    return id;
  }

  function t(key, vars) {
    let str = (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
    if (vars) {
      Object.keys(vars).forEach((k) => {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(vars[k]));
      });
    }
    return str;
  }

  function showToast(msg) {
    const region = document.getElementById('toast-region');
    if (!region) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.dataset.state = 'entering';
    el.textContent = msg;
    region.appendChild(el);
    window.requestAnimationFrame(() => { el.dataset.state = 'visible'; });
    window.setTimeout(() => {
      el.dataset.state = 'leaving';
      window.setTimeout(() => el.remove(), 190);
    }, 3000);
  }

  // Scale 1280x800 shell uniformly inside viewport
  function updateStageScale() {
    const stage = document.getElementById('atm-stage');
    const shell = document.getElementById('atm-shell');
    if (!stage || !shell) return;
    const s = Math.max(0.15, Math.min((window.innerWidth - 40) / 1280, (window.innerHeight - 40) / 800, 1.1));
    stage.style.width = `${1280 * s}px`;
    stage.style.height = `${800 * s}px`;
    shell.style.transform = `scale(${s})`;
  }

  // Idle slideshow
  function showSlide(idx) {
    const slides = document.querySelectorAll('#attract-slides .attract-slide');
    const dots = document.querySelectorAll('#idle-dots .idle-dot');
    state.slideIdx = ((idx % slides.length) + slides.length) % slides.length;
    slides.forEach((el, i) => {
      const on = i === state.slideIdx;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-hidden', String(!on));
    });
    dots.forEach((d, i) => d.classList.toggle('is-active', i === state.slideIdx));
  }

  function startSlideshow() {
    stopSlideshow();
    if (prefersReducedMotion) return;
    state.slideTimer = window.setInterval(() => {
      if (state.screen === 'attract') showSlide(state.slideIdx + 1);
    }, CONFIG.SLIDESHOW_MS);
  }

  function stopSlideshow() {
    if (state.slideTimer) { window.clearInterval(state.slideTimer); state.slideTimer = null; }
  }

  // Inactivity timeout modal
  const IDLE_ELIGIBLE_SCREENS = new Set(['menu', 'withdraw', 'deposit', 'transfer', 'bills', 'balance', 'history', 'change-pin']);

  function clearIdleTimers() {
    if (state.idleWatchTimer) { window.clearTimeout(state.idleWatchTimer); state.idleWatchTimer = null; }
    if (state.idleModalInterval) { window.clearInterval(state.idleModalInterval); state.idleModalInterval = null; }
  }

  function resetSilentIdleWatch() {
    clearIdleTimers();
    if (!state.authenticated || !IDLE_ELIGIBLE_SCREENS.has(state.screen) || state.idleModalOpen) return;
    state.idleWatchTimer = window.setTimeout(openIdleTimeoutModal, CONFIG.IDLE_BEFORE_MODAL_MS);
  }

  function openIdleTimeoutModal() {
    if (!state.authenticated || state.idleModalOpen) return;
    clearIdleTimers();
    state.idleModalOpen = true;
    state.idleModalSecs = CONFIG.IDLE_MODAL_SECS;

    const overlay = document.getElementById('idle-timeout-modal');
    const secsEl = document.getElementById('idle-modal-secs');
    const barEl = document.getElementById('idle-modal-bar');
    secsEl.textContent = `${state.idleModalSecs}s`;
    barEl.style.transform = 'scaleX(1)';
    overlay.hidden = false;
    window.requestAnimationFrame(() => { overlay.dataset.open = 'true'; });
    HardwareAudio.urgentBeep();
    document.getElementById('btn-idle-yes').focus();

    state.idleModalInterval = window.setInterval(() => {
      state.idleModalSecs -= 1;
      secsEl.textContent = `${Math.max(0, state.idleModalSecs)}s`;
      barEl.style.transform = `scaleX(${Math.max(0, state.idleModalSecs / CONFIG.IDLE_MODAL_SECS)})`;
      if (state.idleModalSecs <= 5 && state.idleModalSecs > 0) HardwareAudio.urgentBeep();
      if (state.idleModalSecs <= 0) {
        closeIdleTimeoutModal(false);
        startCardReturnExit();
      }
    }, 1000);
  }

  function closeIdleTimeoutModal(continueSession) {
    if (!state.idleModalOpen) return;
    state.idleModalOpen = false;
    clearIdleTimers();
    const overlay = document.getElementById('idle-timeout-modal');
    overlay.dataset.open = 'false';
    window.setTimeout(() => { if (!state.idleModalOpen) overlay.hidden = true; }, 210);
    if (continueSession && state.authenticated) resetSilentIdleWatch();
  }

  // Screen router
  function showScreen(screenId) {
    state.screen = screenId;
    document.documentElement.dataset.screen = screenId;

    const topbar = document.getElementById('atm-topbar');
    const topbarControls = document.getElementById('atm-topbar-controls');
    const isIdle = screenId === 'attract';
    const showRightControls = ['menu', 'withdraw', 'deposit', 'transfer', 'bills', 'balance', 'history', 'change-pin'].includes(screenId);

    topbar.hidden = isIdle;
    topbarControls.hidden = !showRightControls;

    document.querySelectorAll('.screen').forEach((sec) => {
      const match = sec.dataset.screenId === screenId;
      if (match) {
        sec.hidden = false;
        sec.classList.add('is-entering');
        window.requestAnimationFrame(() => sec.classList.remove('is-entering'));
      } else {
        sec.hidden = true;
        sec.classList.remove('is-entering');
      }
    });

    if (isIdle) {
      clearHwTimers();
      clearIdleTimers();
      state.authenticated = false;
      state.customer = null;
      state.accounts = [];
      state.activeAccountId = null;
      state.privacyMasked = true;
      state.hType = 'all';
      state.hAcct = 'all';
      state.hSearch = '';
      state.cpActive = 'current';
      state.cpValues = { current: '', next: '', confirm: '' };
      if (state.lang !== 'en') setLanguage('en');
      else syncPrivacyButtons();
      showSlide(0);
      startSlideshow();
    } else {
      stopSlideshow();
      if (IDLE_ELIGIBLE_SCREENS.has(screenId)) resetSilentIdleWatch();
      else clearIdleTimers();
    }
  }

  // Card reading, language selection & PIN entry
  function startCardInsertion() {
    if (state.screen !== 'attract') return;
    clearHwTimers();
    HardwareAudio.eppBeep();
    showScreen('card-read');

    const bar = document.getElementById('card-read-bar');
    bar.style.transform = 'scaleX(0)';
    if (!prefersReducedMotion) {
      bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration: CONFIG.CARD_READ_MS,
        easing: 'linear',
        fill: 'forwards'
      });
    } else {
      bar.style.transform = 'scaleX(1)';
    }

    hwTimeout(() => {
      showScreen('language');
    }, CONFIG.CARD_READ_MS);
  }

  function focusPinNativeInput() {
    if (state.screen !== 'pin' || !document.getElementById('pin-blocked-panel').hidden) return;
    const nativeInput = document.getElementById('pin-native-input');
    if (!nativeInput) return;
    nativeInput.focus({ preventScroll: true });
    const len = nativeInput.value.length;
    try { nativeInput.setSelectionRange(len, len); } catch (_e) {}
  }

  async function openPinScreen() {
    state.pinInput = '';
    document.getElementById('pin-error-banner').hidden = true;
    renderPinSlots();
    const auth = await service.auth.getStatus();
    updatePinBlockState(auth);
    showScreen('pin');
    if (!auth.blocked && window.matchMedia('(pointer: coarse)').matches) {
      focusPinNativeInput();
    }
  }

  function updatePinBlockState(auth) {
    document.getElementById('pin-active-panel').hidden = auth.blocked;
    document.getElementById('pin-blocked-panel').hidden = !auth.blocked;
    if (!auth.blocked) {
      const rem = Math.max(0, CONFIG.MAX_PIN_ATTEMPTS - auth.failedAttempts);
      const pill = document.getElementById('pin-attempts-pill');
      pill.textContent = t('pin.attempts', { rem, max: CONFIG.MAX_PIN_ATTEMPTS });
      pill.className = `pill tabular-nums ${rem === 1 ? 'pill--danger' : rem === 2 ? 'pill--warn' : 'pill--neutral'}`;
    }
  }

  function renderPinSlots() {
    const slots = document.querySelectorAll('#pin-slots .pin-slot');
    slots.forEach((s, i) => {
      s.classList.toggle('is-filled', i < state.pinInput.length);
      s.classList.toggle('is-active', i === state.pinInput.length);
    });
    document.getElementById('pin-slots').setAttribute('aria-label', t('pin.ariaDigits', { count: state.pinInput.length }));
    const nativeInput = document.getElementById('pin-native-input');
    if (nativeInput && nativeInput.value !== state.pinInput) {
      nativeInput.value = state.pinInput;
    }
  }

  async function submitPhysicalPin() {
    if (state.pinInput.length < 4) return;
    const nativeInput = document.getElementById('pin-native-input');
    const res = await service.auth.verifyPin(state.pinInput);
    if (res.ok) {
      HardwareAudio.eppBeep();
      state.authenticated = true;
      state.customer = res.customer;
      state.accounts = res.accounts;
      state.activeAccountId = res.accounts[0].accountId;
      state.privacyMasked = true;
      state.pinInput = '';
      if (nativeInput) {
        nativeInput.value = '';
        nativeInput.blur();
      }
      syncPrivacyButtons();
      await renderMainMenu();
      showScreen('menu');
      return;
    }

    HardwareAudio.errorBeep();
    state.pinInput = '';
    renderPinSlots();
    const status = await service.auth.getStatus();
    updatePinBlockState(status);
    if (status.blocked && nativeInput) nativeInput.blur();

    if (!res.blocked) {
      const banner = document.getElementById('pin-error-banner');
      document.getElementById('pin-error-text').textContent = t('pin.errWrong', { rem: res.remaining });
      banner.hidden = false;
      if (!prefersReducedMotion) {
        document.getElementById('pin-slots').animate(
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(0)' }],
          { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
        );
      }
    }
  }

  // Main menu
  async function refreshAccounts() {
    state.accounts = await service.accounts.listAccounts();
    if (!state.accounts.some((a) => a.accountId === state.activeAccountId)) {
      state.activeAccountId = state.accounts[0].accountId;
    }
  }

  const getActiveAcct = () => state.accounts.find((a) => a.accountId === state.activeAccountId) || state.accounts[0];

  async function renderMainMenu() {
    await refreshAccounts();
    document.getElementById('menu-holder-name').textContent = state.customer.fullName;
    const tabs = document.getElementById('menu-acct-tabs');
    tabs.innerHTML = state.accounts.map((a) => `
      <button type="button" class="acct-tab tabular-nums" role="tab" data-switch-acct="${esc(a.accountId)}" aria-selected="${a.accountId === state.activeAccountId}">
        ${esc(a.shortLabel)} · ${esc(maskAcct(a.accountNumber, true))}
      </button>
    `).join('');
    tabs.querySelectorAll('[data-switch-acct]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeAccountId = b.dataset.switchAcct;
        HardwareAudio.eppBeep();
        renderMainMenu();
      });
    });
  }

  function populateAccountSelect(selectId) {
    const sel = document.getElementById(selectId);
    sel.innerHTML = state.accounts.map((a) => `
      <option value="${esc(a.accountId)}" ${a.accountId === state.activeAccountId ? 'selected' : ''}>
        ${esc(a.label)} (${esc(maskAcct(a.accountNumber, true))})
      </option>
    `).join('');
  }

  // Withdraw cash
  async function openWithdrawScreen() {
    await refreshAccounts();
    state.wAmount = 0;
    state.wMix = 'standard';
    populateAccountSelect('withdraw-acct-select');
    document.getElementById('withdraw-custom-input').value = '';
    document.getElementById('withdraw-error-banner').hidden = true;
    document.getElementById('withdraw-step-entry').hidden = false;
    document.getElementById('withdraw-step-confirm').hidden = true;
    syncWithdrawMixUI();
    updateWithdrawPreview();
    showScreen('withdraw');
  }

  function syncWithdrawMixUI() {
    document.querySelectorAll('[data-w-mix]').forEach((b) => b.classList.toggle('is-active', b.dataset.wMix === state.wMix));
  }

  function updateWithdrawPreview() {
    state.activeAccountId = document.getElementById('withdraw-acct-select').value || state.activeAccountId;
    const acct = getActiveAcct();
    const dailyLeft = Math.max(0, CONFIG.LIMITS.WITHDRAW_DAILY_MAX - acct.dailyWithdrawn);
    const plan = service.computeBillPlan(state.wAmount, state.wMix);

    document.querySelectorAll('#withdraw-presets .preset-btn').forEach((b) => {
      b.classList.toggle('is-selected', Number(b.dataset.wPreset) === state.wAmount && state.wAmount > 0);
    });

    document.getElementById('w-preview-amount').textContent = formatPHP(state.wAmount);
    document.getElementById('w-preview-bills').textContent = plan.bills > 0 ? t('withdraw.billsCount', { text: plan.text, bills: plan.bills }) : '—';
    document.getElementById('w-preview-limit').textContent = formatPHP(dailyLeft);
    document.getElementById('w-preview-fee').textContent = t('withdraw.feeOnUs');

    let err = '';
    if (state.wAmount > 0) {
      if (state.wAmount % CONFIG.LIMITS.NOTE_MULTIPLE !== 0) err = t('withdraw.errMultiple');
      else if (state.wAmount > CONFIG.LIMITS.WITHDRAW_SINGLE_MAX) err = t('withdraw.errSingleMax', { max: formatPHP(CONFIG.LIMITS.WITHDRAW_SINGLE_MAX) });
      else if (plan.bills > CONFIG.LIMITS.WITHDRAW_MAX_BILLS) err = t('withdraw.errMaxBills', { max: CONFIG.LIMITS.WITHDRAW_MAX_BILLS, bills: plan.bills });
      else if (state.wAmount > dailyLeft) err = t('withdraw.errDailyLeft', { left: formatPHP(dailyLeft) });
      else if (state.wAmount > acct.balance) err = t('withdraw.errInsufficient');
    }

    document.getElementById('withdraw-error-banner').hidden = !err;
    document.getElementById('withdraw-error-text').textContent = err;
    document.getElementById('btn-w-continue').disabled = state.wAmount < 100 || Boolean(err);
  }

  function openWithdrawConfirm() {
    const acct = getActiveAcct();
    const plan = service.computeBillPlan(state.wAmount, state.wMix);
    document.getElementById('w-fee-disclosure-copy').textContent = t('withdraw.feeDiscCopy');

    document.getElementById('w-confirm-acct').textContent = `${acct.label} (${maskAcct(acct.accountNumber, true)})`;
    document.getElementById('w-confirm-amount').textContent = formatPHP(state.wAmount);
    document.getElementById('w-confirm-fee').textContent = formatPHP(0);
    document.getElementById('w-confirm-total').textContent = formatPHP(state.wAmount);
    document.getElementById('w-confirm-notes').textContent = t('withdraw.notesSummary', { text: plan.text, bills: plan.bills });

    document.getElementById('withdraw-step-entry').hidden = true;
    document.getElementById('withdraw-step-confirm').hidden = false;
  }

  // Deposit cash
  async function openDepositScreen(preserveBin = false) {
    await refreshAccounts();
    if (!preserveBin) state.camCounts = { 1000: 0, 500: 0, 100: 0 };
    populateAccountSelect('cam-acct-select');
    document.getElementById('cam-step-insert').hidden = false;
    document.getElementById('cam-step-counting').hidden = true;
    document.getElementById('cam-step-verify').hidden = true;
    updateCamBinUI();
    showScreen('deposit');
  }

  function updateCamBinUI() {
    state.activeAccountId = document.getElementById('cam-acct-select').value || state.activeAccountId;
    const acct = getActiveAcct();
    const c = state.camCounts;
    const totalBills = c[1000] + c[500] + c[100];
    const totalAmount = c[1000] * 1000 + c[500] * 500 + c[100] * 100;
    const dailyLeft = Math.max(0, CONFIG.LIMITS.DEPOSIT_DAILY_MAX - acct.dailyDeposited);

    document.getElementById('cam-cnt-1000').textContent = String(c[1000]);
    document.getElementById('cam-cnt-500').textContent = String(c[500]);
    document.getElementById('cam-cnt-100').textContent = String(c[100]);
    document.getElementById('cam-total-bills').textContent = t('cam.billsInBinVal', { count: totalBills, max: CONFIG.LIMITS.CAM_MAX_BILLS });
    document.getElementById('cam-total-amount').textContent = formatPHP(totalAmount);
    document.getElementById('cam-daily-left').textContent = formatPHP(dailyLeft);

    let err = '';
    if (totalBills > CONFIG.LIMITS.CAM_MAX_BILLS) err = t('cam.errMaxBills', { max: CONFIG.LIMITS.CAM_MAX_BILLS });
    else if (totalAmount > dailyLeft) err = t('cam.errDailyLeft', { left: formatPHP(dailyLeft) });

    document.getElementById('cam-error-banner').hidden = !err;
    document.getElementById('cam-error-text').textContent = err;
    document.getElementById('btn-cam-count').disabled = totalBills === 0 || Boolean(err);
  }

  function renderCamVerifySummary() {
    const c = state.camCounts;
    const acct = getActiveAcct();
    const totalAmt = c[1000] * 1000 + c[500] * 500 + c[100] * 100;
    const totalB = c[1000] + c[500] + c[100];
    const rows = [1000, 500, 100]
      .filter((d) => c[d] > 0)
      .map((d) => `<div class="cam-break-row tabular-nums"><span>${c[d]} × ₱${d.toLocaleString('en-PH')}</span><strong>${formatPHP(c[d] * d)}</strong></div>`)
      .join('');
    document.getElementById('cam-verify-breakdown').innerHTML =
      rows + `<div class="cam-break-row tabular-nums" style="padding-top:8px;border-top:1px solid var(--border-hairline);"><span>${esc(t('cam.totalVerified'))}</span><strong>${esc(t('cam.billCount', { count: totalB }))}</strong></div>`;
    document.getElementById('cam-verify-acct').textContent = `${acct.shortLabel} (${maskAcct(acct.accountNumber, true)})`;
    document.getElementById('cam-verify-total').textContent = formatPHP(totalAmt);
  }

  function runCamCountingSequence() {
    clearHwTimers();
    document.getElementById('cam-step-insert').hidden = true;
    document.getElementById('cam-step-counting').hidden = false;
    document.getElementById('cam-step-verify').hidden = true;

    const bar = document.getElementById('cam-count-bar');
    bar.style.transform = 'scaleX(0)';
    if (!prefersReducedMotion) {
      bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration: CONFIG.CAM_COUNT_MS,
        easing: 'linear',
        fill: 'forwards'
      });
    } else {
      bar.style.transform = 'scaleX(1)';
    }

    const totalBills = Math.min(10, state.camCounts[1000] + state.camCounts[500] + state.camCounts[100]);
    for (let i = 0; i < totalBills; i++) {
      hwTimeout(() => HardwareAudio.billPulse(), 240 + i * Math.floor((CONFIG.CAM_COUNT_MS - 400) / Math.max(1, totalBills)));
    }

    hwTimeout(() => {
      renderCamVerifySummary();
      document.getElementById('cam-step-counting').hidden = true;
      document.getElementById('cam-step-verify').hidden = false;
    }, CONFIG.CAM_COUNT_MS);
  }

  // Fund transfer & pay bills
  async function openTransferScreen() {
    await refreshAccounts();
    state.tCat = 'all';
    state.tSearch = '';
    populateAccountSelect('transfer-src-acct');
    document.getElementById('transfer-search').value = '';
    document.getElementById('transfer-acct-input').value = '';
    document.getElementById('transfer-name-input').value = '';
    document.getElementById('transfer-amt-input').value = '';
    document.getElementById('transfer-note-input').value = '';
    document.getElementById('transfer-error-banner').hidden = true;
    document.getElementById('transfer-step-entry').hidden = false;
    document.getElementById('transfer-step-confirm').hidden = true;
    renderInstitutionGrid();
    selectInstitution(state.tInstId);
    showScreen('transfer');
  }

  function renderInstitutionGrid() {
    const grid = document.getElementById('transfer-inst-grid');
    const q = state.tSearch.trim().toLowerCase();
    const items = PH_INSTITUTIONS.filter((i) => (state.tCat === 'all' || i.category === state.tCat) && (!q || `${i.name} ${i.short}`.toLowerCase().includes(q)));
    grid.innerHTML = '';
    if (!items.length) {
      grid.innerHTML = `<div class="empty-note" style="grid-column:1/-1;">${esc(t('transfer.noMatch'))}</div>`;
      return;
    }
    items.forEach((inst) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `partner-card${inst.id === state.tInstId ? ' is-selected' : ''}`;
      btn.dataset.instId = inst.id;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(inst.id === state.tInstId));

      const slot = document.createElement('span');
      slot.className = 'brand-slot brand-slot--tile';
      const img = document.createElement('img');
      img.className = 'brand-logo-img';
      img.src = inst.logoPath;
      img.alt = inst.name;
      img.loading = 'lazy';
      const fb = document.createElement('span');
      fb.className = 'brand-logo-fallback';
      fb.textContent = inst.short;
      img.addEventListener('load', () => { img.dataset.loaded = 'true'; fb.hidden = true; });
      img.addEventListener('error', () => { img.hidden = true; fb.hidden = false; });
      slot.append(img, fb);

      const nm = document.createElement('span');
      nm.className = 'partner-card__name';
      nm.textContent = inst.name;

      const sub = document.createElement('span');
      sub.className = 'partner-card__sub';
      sub.textContent = inst.rails.map((r) => CONFIG.RAILS[r].name).join(' · ');

      btn.append(slot, nm, sub);
      btn.addEventListener('click', () => { HardwareAudio.eppBeep(); selectInstitution(inst.id); });
      grid.appendChild(btn);
    });
  }

  function selectInstitution(id) {
    const inst = PH_INSTITUTIONS.find((i) => i.id === id) || PH_INSTITUTIONS[0];
    state.tInstId = inst.id;
    document.querySelectorAll('#transfer-inst-grid .partner-card').forEach((c) => {
      const sel = c.dataset.instId === inst.id;
      c.classList.toggle('is-selected', sel);
      c.setAttribute('aria-checked', String(sel));
    });
    document.getElementById('transfer-acct-label').textContent = inst.acctLabel;
    document.getElementById('transfer-acct-input').placeholder = inst.isMobile
      ? '09171234567'
      : inst.minLen === inst.maxLen
        ? t('transfer.digitsPlaceholder', { n: inst.minLen })
        : t('transfer.digitsRangePlaceholder', { min: inst.minLen, max: inst.maxLen });

    const singleRail = inst.rails.length === 1;
    document.querySelectorAll('#transfer-rail-grid [data-rail]').forEach((btn) => {
      const supported = inst.rails.includes(btn.dataset.rail);
      btn.disabled = !supported;
      btn.hidden = !supported;
      btn.classList.toggle('rail-btn--full', supported && singleRail);
    });
    if (!inst.rails.includes(state.tRail)) {
      selectTransferRail(inst.rails[0]);
    } else {
      selectTransferRail(state.tRail);
    }
  }

  function selectTransferRail(rail) {
    state.tRail = rail;
    document.querySelectorAll('#transfer-rail-grid .rail-btn').forEach((b) => {
      const sel = b.dataset.rail === rail;
      b.classList.toggle('is-selected', sel);
      b.setAttribute('aria-checked', String(sel));
    });
  }

  async function openTransferReview() {
    const errBox = document.getElementById('transfer-error-banner');
    errBox.hidden = true;
    const accountId = document.getElementById('transfer-src-acct').value;
    const acct = state.accounts.find((a) => a.accountId === accountId);
    const inst = PH_INSTITUTIONS.find((i) => i.id === state.tInstId);
    const railInfo = CONFIG.RAILS[state.tRail];
    const recAcct = document.getElementById('transfer-acct-input').value.replace(/\D/g, '');
    const recName = document.getElementById('transfer-name-input').value.trim();
    const amount = round2(Number(document.getElementById('transfer-amt-input').value.replace(/,/g, '')));
    const note = document.getElementById('transfer-note-input').value.trim();

    let err = '';
    const lenSpec = inst.minLen === inst.maxLen ? String(inst.minLen) : `${inst.minLen}–${inst.maxLen}`;
    if (recAcct.length < inst.minLen || recAcct.length > inst.maxLen) err = t('transfer.errDigits', { inst: inst.name, len: lenSpec });
    else if (state.tRail === 'internal' && recAcct === acct.accountNumber.replace(/\D/g, '')) err = t('transfer.errSameAcct');
    else if (recName.length < 3) err = t('transfer.errRecName');
    else if (!Number.isFinite(amount) || amount < 1) err = t('transfer.errAmount');
    else if (amount > railInfo.txnLimit) err = t('transfer.errLimit', { rail: railInfo.name, limit: formatPHP(railInfo.txnLimit) });
    else if (round2(amount + railInfo.fee) > acct.balance) err = t('transfer.errInsufficient', { need: formatPHP(amount + railInfo.fee) });

    if (err) {
      HardwareAudio.errorBeep();
      document.getElementById('transfer-error-text').textContent = err;
      errBox.hidden = false;
      return;
    }

    state.tDraft = { accountId, institutionId: inst.id, rail: state.tRail, recipientAccount: recAcct, recipientName: recName, amount, note, payeeResult: null };
    const railTag = state.tRail === 'internal' ? t('transfer.railInstant') : state.tRail === 'instapay' ? t('transfer.railRealTime') : t('transfer.railBatch');
    const settleKey = state.tRail === 'internal' ? 'transfer.settleInternal' : state.tRail === 'instapay' ? 'transfer.settleInstapay' : 'transfer.settlePesonet';
    document.getElementById('t-confirm-rail').textContent = `${railInfo.name} · ${railTag}`;
    document.getElementById('t-confirm-from').textContent = `${acct.shortLabel} (${maskAcct(acct.accountNumber, true)})`;
    document.getElementById('t-confirm-bank').textContent = inst.name;
    document.getElementById('t-confirm-acct').textContent = recAcct;
    document.getElementById('t-confirm-name').textContent = recName;
    document.getElementById('t-confirm-amount').textContent = formatPHP(amount);
    document.getElementById('t-confirm-fee').textContent = formatPHP(railInfo.fee);
    document.getElementById('t-confirm-settle').textContent = t(settleKey);
    document.getElementById('t-confirm-total').textContent = formatPHP(amount + railInfo.fee);

    const pv = document.getElementById('t-payee-banner');
    const authBtn = document.getElementById('btn-transfer-authorize');
    pv.dataset.state = 'checking';
    document.getElementById('t-payee-title').textContent = state.tRail === 'internal'
      ? t('transfer.payeeTitleInternal')
      : t('transfer.payeeTitleExternal');
    document.getElementById('t-payee-desc').textContent = t('transfer.payeeChecking', { inst: inst.name });
    document.getElementById('t-payee-alias').textContent = '—';
    authBtn.disabled = true;

    document.getElementById('transfer-step-entry').hidden = true;
    document.getElementById('transfer-step-confirm').hidden = false;

    const result = await service.validatePayee(state.tDraft);
    if (state.tDraft) state.tDraft.payeeResult = result;
    pv.dataset.state = 'ready';
    document.getElementById('t-payee-desc').textContent = t(result.descKey, result.descVars);
    document.getElementById('t-payee-alias').textContent = result.alias;
    if (result.resolvedName) {
      document.getElementById('t-confirm-name').textContent = result.resolvedName;
    }
    authBtn.disabled = false;
  }

  // Pay bills
  async function openBillsScreen() {
    await refreshAccounts();
    state.bCat = 'all';
    state.bSearch = '';
    populateAccountSelect('bills-src-acct');
    document.getElementById('bills-search').value = '';
    document.getElementById('bills-ref-input').value = '';
    document.getElementById('bills-sub-input').value = state.customer.fullName;
    document.getElementById('bills-amt-input').value = '';
    document.getElementById('bills-error-banner').hidden = true;
    document.getElementById('bills-step-entry').hidden = false;
    document.getElementById('bills-step-confirm').hidden = true;
    renderBillerGrid();
    selectBiller(state.bId);
    showScreen('bills');
  }

  function renderBillerGrid() {
    const grid = document.getElementById('bills-grid');
    const q = state.bSearch.trim().toLowerCase();
    const items = PH_BILLERS.filter((b) => (state.bCat === 'all' || b.category === state.bCat) && (!q || `${b.name} ${b.short} ${b.category}`.toLowerCase().includes(q)));
    grid.innerHTML = '';
    if (!items.length) {
      grid.innerHTML = `<div class="empty-note" style="grid-column:1/-1;">${esc(t('bills.noMatch'))}</div>`;
      return;
    }
    const catKeys = { utilities: 'bills.catUtilities', telecom: 'bills.catTelecom', government: 'bills.catGovernment' };
    items.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `partner-card${b.id === state.bId ? ' is-selected' : ''}`;
      btn.dataset.billerId = b.id;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(b.id === state.bId));

      const slot = document.createElement('span');
      slot.className = 'brand-slot brand-slot--tile';
      const img = document.createElement('img');
      img.className = 'brand-logo-img';
      img.src = b.logoPath;
      img.alt = b.name;
      img.loading = 'lazy';
      const fb = document.createElement('span');
      fb.className = 'brand-logo-fallback';
      fb.textContent = b.short;
      img.addEventListener('load', () => { img.dataset.loaded = 'true'; fb.hidden = true; });
      img.addEventListener('error', () => { img.hidden = true; fb.hidden = false; });
      slot.append(img, fb);

      const nm = document.createElement('span');
      nm.className = 'partner-card__name';
      nm.textContent = b.name;

      const sub = document.createElement('span');
      sub.className = 'partner-card__sub';
      sub.textContent = t(catKeys[b.category] || 'bills.catUtilities');

      btn.append(slot, nm, sub);
      btn.addEventListener('click', () => { HardwareAudio.eppBeep(); selectBiller(b.id); });
      grid.appendChild(btn);
    });
  }

  function selectBiller(id) {
    const b = PH_BILLERS.find((x) => x.id === id) || PH_BILLERS[0];
    state.bId = b.id;
    document.querySelectorAll('#bills-grid .partner-card').forEach((c) => {
      const sel = c.dataset.billerId === b.id;
      c.classList.toggle('is-selected', sel);
      c.setAttribute('aria-checked', String(sel));
    });
    document.getElementById('b-selected-name').textContent = b.name;
    document.getElementById('b-selected-note').textContent = t(b.noteKey);
    document.getElementById('bills-ref-label').textContent = b.refLabel;
    document.getElementById('bills-ref-input').placeholder = b.alphanumeric
      ? 'S2612000481920'
      : b.minLen === b.maxLen
        ? t('transfer.digitsPlaceholder', { n: b.minLen })
        : t('transfer.digitsRangePlaceholder', { min: b.minLen, max: b.maxLen });
    document.getElementById('bills-fee-val').textContent = formatPHP(b.fee);
  }

  function openBillsReview() {
    const errBox = document.getElementById('bills-error-banner');
    errBox.hidden = true;
    const accountId = document.getElementById('bills-src-acct').value;
    const acct = state.accounts.find((a) => a.accountId === accountId);
    const b = PH_BILLERS.find((x) => x.id === state.bId);
    const rawRef = document.getElementById('bills-ref-input').value.trim();
    const refNumber = b.alphanumeric ? rawRef.replace(/[^A-Za-z0-9]/g, '') : rawRef.replace(/\D/g, '');
    const subscriber = document.getElementById('bills-sub-input').value.trim();
    const amount = round2(Number(document.getElementById('bills-amt-input').value.replace(/,/g, '')));

    let err = '';
    const lenSpec = b.minLen === b.maxLen ? String(b.minLen) : `${b.minLen}–${b.maxLen}`;
    if (refNumber.length < b.minLen || refNumber.length > b.maxLen) err = t(b.alphanumeric ? 'bills.errRefChars' : 'bills.errRefDigits', { biller: b.name, len: lenSpec });
    else if (subscriber.length < 2) err = t('bills.errSub');
    else if (!Number.isFinite(amount) || amount < 1) err = t('bills.errAmount');
    else if (round2(amount + b.fee) > acct.balance) err = t('bills.errInsufficient', { need: formatPHP(amount + b.fee) });

    if (err) {
      HardwareAudio.errorBeep();
      document.getElementById('bills-error-text').textContent = err;
      errBox.hidden = false;
      return;
    }

    state.bDraft = { accountId, billerId: b.id, refNumber, subscriber, amount };
    document.getElementById('b-confirm-biller').textContent = b.name;
    document.getElementById('b-confirm-ref-lbl').textContent = b.refLabel;
    document.getElementById('b-confirm-ref').textContent = refNumber;
    document.getElementById('b-confirm-sub').textContent = subscriber;
    document.getElementById('b-confirm-acct').textContent = `${acct.shortLabel} (${maskAcct(acct.accountNumber, true)})`;
    document.getElementById('b-confirm-amt').textContent = formatPHP(amount);
    document.getElementById('b-confirm-fee').textContent = formatPHP(b.fee);
    document.getElementById('b-confirm-total').textContent = formatPHP(amount + b.fee);

    document.getElementById('bills-step-entry').hidden = true;
    document.getElementById('bills-step-confirm').hidden = false;
  }

  // Balance inquiry, history & change PIN
  async function renderBalanceScreen() {
    await refreshAccounts();
    document.getElementById('balance-cards-grid').innerHTML = state.accounts.map((a) => `
      <article class="bal-card${a.accountId === state.activeAccountId ? ' is-active' : ''}">
        <div class="bal-card__head">
          <div>
            <h2>${esc(a.label)}</h2>
            <p class="tabular-nums">${esc(a.accountNumber)}</p>
          </div>
          <span class="pill pill--ok">${esc(t('balance.statusActive'))}</span>
        </div>
        <div>
          <span class="field__label">${esc(t('balance.available'))}</span>
          <div class="bal-card__figure tabular-nums">${esc(formatPHP(a.balance))}</div>
        </div>
        <div class="bal-card__metrics tabular-nums">
          <div><span>${esc(t('balance.ledger'))}</span><strong>${esc(formatPHP(a.balance + a.holdAmount))}</strong></div>
          <div><span>${esc(t('balance.atmLimitLeft'))}</span><strong>${esc(formatPHP(Math.max(0, CONFIG.LIMITS.WITHDRAW_DAILY_MAX - a.dailyWithdrawn)))}</strong></div>
          <div><span>${esc(t('balance.instapayLimitLeft'))}</span><strong>${esc(formatPHP(Math.max(0, CONFIG.RAILS.instapay.dailyLimit - a.dailyTransferred)))}</strong></div>
        </div>
      </article>
    `).join('');
  }

  async function renderHistoryScreen() {
    await refreshAccounts();
    const masked = state.privacyMasked;
    const sel = document.getElementById('history-acct-filter');
    sel.innerHTML = `<option value="all">${esc(t('history.allAccounts'))}</option>` + state.accounts.map((a) => `
      <option value="${esc(a.accountId)}" ${state.hAcct === a.accountId ? 'selected' : ''}>${esc(a.shortLabel)} (${esc(maskAcct(a.accountNumber, masked))})</option>
    `).join('');

    const rows = await service.transactions.list({ accountId: state.hAcct, type: state.hType, search: state.hSearch, sort: state.hSort });
    document.getElementById('history-empty').hidden = rows.length > 0;
    const typeKeys = { withdraw: 'history.typeWithdraw', deposit: 'history.typeDeposit', transfer: 'history.typeTransfer', bill: 'history.typeBill' };
    const tbody = document.getElementById('history-tbody');
    tbody.innerHTML = rows.map((tx) => {
      const sign = tx.direction === 'credit' ? '+' : '−';
      const amt = masked ? `${sign} ₱ ••••` : `${sign} ${formatPHP(tx.totalAmount)}`;
      const pill = tx.type === 'deposit' ? 'pill--ok' : tx.type === 'transfer' ? 'pill--info' : 'pill--neutral';
      const typeLabel = t(typeKeys[tx.type] || 'history.typeTransfer');
      return `
        <tr>
          <td class="tabular-nums nowrap">${esc(formatDateParts(tx.timestamp).short)}</td>
          <td class="mono-code nowrap">${esc(tx.referenceId)}</td>
          <td><strong>${esc(tx.title)}</strong><span class="row-sub">${esc(tx.counterparty || tx.channel)}</span></td>
          <td><span class="pill ${pill}">${esc(typeLabel)}</span></td>
          <td class="text-right tabular-nums nowrap ${tx.direction === 'credit' ? 'amt-credit' : 'amt-debit'}">${esc(amt)}</td>
          <td class="text-right tabular-nums nowrap">${esc(maskPHP(tx.balanceAfter, masked))}</td>
          <td class="text-right"><button type="button" class="btn btn--ghost btn--sm" data-view-slip="${esc(tx.referenceId)}">${esc(t('history.viewBtn'))}</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-view-slip]').forEach((b) => {
      b.addEventListener('click', async () => {
        const tx = await service.transactions.findByRef(b.dataset.viewSlip);
        if (tx) openHistorySlipSummary(tx);
      });
    });
  }

  // Change PIN
  const CP_FIELD_ORDER = ['current', 'next', 'confirm'];

  function focusChangePinNativeInput(field) {
    if (state.screen !== 'change-pin') return;
    const inp = document.getElementById(`cp-native-${field}`);
    if (!inp) return;
    inp.focus({ preventScroll: true });
    const len = inp.value.length;
    try { inp.setSelectionRange(len, len); } catch (_e) {}
  }

  function blurChangePinNativeInputs() {
    CP_FIELD_ORDER.forEach((field) => {
      const inp = document.getElementById(`cp-native-${field}`);
      if (inp) {
        inp.value = '';
        if (document.activeElement === inp) inp.blur();
      }
    });
  }

  function openChangePinScreen() {
    state.cpActive = 'current';
    state.cpValues = { current: '', next: '', confirm: '' };
    document.getElementById('cp-error-banner').hidden = true;
    renderChangePinSlots();
    showScreen('change-pin');
    if (window.matchMedia('(pointer: coarse)').matches) {
      focusChangePinNativeInput('current');
    }
  }

  function renderChangePinSlots() {
    CP_FIELD_ORDER.forEach((field) => {
      const val = state.cpValues[field];
      const row = document.querySelector(`#cp-fields [data-cp-field="${field}"]`);
      const container = document.getElementById(`cp-slots-${field}`);
      const nativeInp = document.getElementById(`cp-native-${field}`);
      if (nativeInp && nativeInp.value !== val) nativeInp.value = val;
      if (!row || !container) return;
      row.classList.toggle('is-focused', state.cpActive === field);
      container.querySelectorAll('.cp-slot').forEach((slot, i) => {
        slot.classList.toggle('is-filled', i < val.length);
        slot.classList.toggle('is-active', state.cpActive === field && i === val.length);
      });
      container.setAttribute('aria-label', t('changePin.ariaDigits', { count: val.length }));
    });
  }

  function showChangePinError(field, message) {
    HardwareAudio.errorBeep();
    state.cpActive = field;
    if (field === 'current' || field === 'confirm') state.cpValues[field] = '';
    if (field === 'next') {
      state.cpValues.next = '';
      state.cpValues.confirm = '';
    }
    renderChangePinSlots();
    const banner = document.getElementById('cp-error-banner');
    document.getElementById('cp-error-text').textContent = message;
    banner.hidden = false;
    const slots = document.getElementById(`cp-slots-${field}`);
    if (slots && !prefersReducedMotion) {
      slots.animate(
        [{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }],
        { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
      );
    }
    if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('cp-native-input')) {
      focusChangePinNativeInput(field);
    }
  }

  async function submitChangePin() {
    const { current, next, confirm } = state.cpValues;
    const check = await service.auth.validatePinChange({ currentPin: current, newPin: next, confirmPin: confirm });
    if (!check.ok) {
      const map = {
        incomplete: t('changePin.errIncomplete'),
        wrongCurrent: t('changePin.errCurrent'),
        samePin: t('changePin.errSame'),
        mismatch: t('changePin.errMismatch'),
        inUse: t('changePin.errInUse')
      };
      showChangePinError(check.field, map[check.code] || t('changePin.errIncomplete'));
      return;
    }

    HardwareAudio.eppBeep();
    clearHwTimers();
    const newPin = next;
    state.cpValues = { current: '', next: '', confirm: '' };
    blurChangePinNativeInputs();
    state.hw.procKey = 'changePin.updating';
    document.getElementById('hw-proc-title').textContent = t(state.hw.procKey);
    showScreen('hw-processing');

    hwTimeout(async () => {
      await service.auth.commitPinChange(newPin);
      HardwareAudio.eppBeep();
      await renderMainMenu();
      showScreen('menu');
      showToast(t('changePin.success'));
    }, 1200);
  }

  // Post-transaction sequence
  function startWithdrawalHardwareSequence() {
    clearHwTimers();
    state.hw.flowKind = 'withdraw';
    state.hw.wantsReceipt = false;
    state.hw.tx = null;
    state.hw.procKey = 'hw.procDefault';

    document.getElementById('hw-proc-title').textContent = t(state.hw.procKey);
    showScreen('hw-processing');

    hwTimeout(async () => {
      try {
        state.hw.tx = await service.commitWithdrawal({
          accountId: state.activeAccountId,
          amount: state.wAmount,
          fee: 0,
          mix: state.wMix
        });
        runReceiptChoiceStep();
      } catch (err) {
        HardwareAudio.errorBeep();
        showToast(err.message);
        await openWithdrawScreen();
      }
    }, CONFIG.PROCESSING_MS);
  }

  function startNonWithdrawalHardwareSequence(procKey, commitFn) {
    clearHwTimers();
    state.hw.flowKind = 'non-withdraw';
    state.hw.wantsReceipt = false;
    state.hw.tx = null;
    state.hw.procKey = procKey;

    document.getElementById('hw-proc-title').textContent = t(procKey);
    showScreen('hw-processing');

    hwTimeout(async () => {
      try {
        state.hw.tx = await commitFn();
        runReceiptChoiceStep();
      } catch (err) {
        HardwareAudio.errorBeep();
        showToast(err.message);
        await renderMainMenu();
        showScreen('menu');
      }
    }, CONFIG.PROCESSING_MS);
  }

  function runReceiptChoiceStep() {
    clearHwTimers();
    showScreen('hw-receipt-choice');
    state.hw.rcptSecs = CONFIG.RECEIPT_CHOICE_SECS;
    const note = document.getElementById('hw-receipt-timer-note');
    note.textContent = t('hw.rcptTimer', { secs: state.hw.rcptSecs });

    hwInterval(() => {
      state.hw.rcptSecs -= 1;
      note.textContent = t('hw.rcptTimer', { secs: Math.max(0, state.hw.rcptSecs) });
      if (state.hw.rcptSecs <= 0) handleReceiptChoice(false);
    }, 1000);
  }

  function handleReceiptChoice(wantsReceipt) {
    clearHwTimers();
    HardwareAudio.eppBeep();
    state.hw.wantsReceipt = wantsReceipt;

    if (state.hw.flowKind === 'withdraw') {
      // Eject card before dispensing cash
      runTakeCardStep({ beforeCash: true });
    } else if (wantsReceipt) {
      runReceiptPrintStep();
    } else {
      showScreen('hw-another');
    }
  }

  function runTakeCardStep({ beforeCash }) {
    clearHwTimers();
    const wrap = document.getElementById('hw-card-wrap');
    const head = document.getElementById('hw-card-headline');
    const sub = document.getElementById('hw-card-sub');
    const secsEl = document.getElementById('hw-card-secs');
    const bar = document.getElementById('hw-card-bar');

    state.hw.cardBeforeCash = beforeCash;
    state.hw.cardUrgent = false;
    wrap.dataset.urgent = 'false';
    head.textContent = t('hw.takeCardTitle');
    sub.textContent = beforeCash ? t('hw.takeCardBeforeCash') : t('hw.takeCardExit');
    let secs = CONFIG.CARD_TAKE_SECS;
    secsEl.textContent = `${secs}s`;
    bar.style.transform = 'scaleX(1)';
    showScreen('hw-take-card');
    document.getElementById('screen-hw-take-card').focus();

    hwInterval(async () => {
      secs -= 1;
      secsEl.textContent = `${Math.max(0, secs)}s`;
      bar.style.transform = `scaleX(${Math.max(0, secs / CONFIG.CARD_TAKE_SECS)})`;
      if (secs <= CONFIG.URGENT_WARN_AT_SECS && secs > 0) {
        state.hw.cardUrgent = true;
        wrap.dataset.urgent = 'true';
        sub.textContent = t('hw.takeCardUrgent');
        HardwareAudio.urgentBeep();
      }
      if (secs <= 0) {
        clearHwTimers();
        if (beforeCash && state.hw.tx) {
          await service.reverseWithdrawalForRetainedCard(state.hw.tx.referenceId);
        }
        runFarewellStep({
          danger: true,
          titleKey: 'hw.cardRetainedTitle',
          subKey: 'hw.cardRetainedSub',
          holdMs: CONFIG.ABORT_HOLD_MS
        });
      }
    }, 1000);
  }

  function handleCardTaken() {
    if (state.screen !== 'hw-take-card') return;
    clearHwTimers();
    HardwareAudio.eppBeep();
    if (state.hw.flowKind === 'withdraw' && state.hw.tx) {
      runCountingCashStep();
    } else {
      runFarewellStep({ danger: false });
    }
  }

  function formatBillBreakdownLabel(tx) {
    const bills = tx.billCount || 1;
    return bills === 1
      ? t('hw.dispensingBillSingle', { text: tx.billText })
      : t('hw.dispensingBills', { text: tx.billText, bills });
  }

  function runCountingCashStep() {
    clearHwTimers();
    const tx = state.hw.tx;
    const bills = tx.billCount || 1;
    const duration = Math.min(5200, 2200 + bills * 220);

    document.getElementById('hw-count-breakdown').textContent = formatBillBreakdownLabel(tx);
    showScreen('hw-counting');

    const bar = document.getElementById('hw-count-bar');
    bar.style.transform = 'scaleX(0)';
    if (!prefersReducedMotion) {
      bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration,
        easing: 'linear',
        fill: 'forwards'
      });
    } else {
      bar.style.transform = 'scaleX(1)';
    }

    const pulseCount = Math.min(bills, 18);
    const span = Math.max(400, duration - 400);
    for (let i = 0; i < pulseCount; i++) {
      hwTimeout(() => HardwareAudio.billPulse(), 220 + Math.floor((i * span) / pulseCount));
    }

    hwTimeout(() => {
      runTakeCashStep();
    }, duration);
  }

  function runTakeCashStep() {
    clearHwTimers();
    const tx = state.hw.tx;
    const wrap = document.getElementById('hw-cash-wrap');
    const sub = document.getElementById('hw-cash-notes');
    const secsEl = document.getElementById('hw-cash-secs');
    const bar = document.getElementById('hw-cash-bar');

    state.hw.cashUrgent = false;
    wrap.dataset.urgent = 'false';
    document.getElementById('hw-cash-total').textContent = formatPHP(tx.amount);
    document.getElementById('hw-cash-headline').textContent = t('hw.takeCashTitle');
    sub.textContent = formatBillBreakdownLabel(tx);

    let secs = CONFIG.CASH_TAKE_SECS;
    secsEl.textContent = `${secs}s`;
    bar.style.transform = 'scaleX(1)';
    showScreen('hw-take-cash');
    document.getElementById('btn-hw-took-cash').focus();

    hwInterval(async () => {
      secs -= 1;
      secsEl.textContent = `${Math.max(0, secs)}s`;
      bar.style.transform = `scaleX(${Math.max(0, secs / CONFIG.CASH_TAKE_SECS)})`;
      if (secs <= CONFIG.URGENT_WARN_AT_SECS && secs > 0) {
        state.hw.cashUrgent = true;
        wrap.dataset.urgent = 'true';
        sub.textContent = t('hw.takeCashUrgent');
        HardwareAudio.urgentBeep();
      }
      if (secs <= 0) {
        clearHwTimers();
        await service.markCashRetracted(tx.referenceId);
        runFarewellStep({
          danger: true,
          titleKey: 'hw.cashRetractedTitle',
          subKey: 'hw.cashRetractedSub',
          subVars: { ref: tx.referenceId },
          holdMs: CONFIG.ABORT_HOLD_MS
        });
      }
    }, 1000);
  }

  function handleCashTaken() {
    clearHwTimers();
    HardwareAudio.eppBeep();
    if (state.hw.wantsReceipt) {
      runReceiptPrintStep();
    } else {
      runFarewellStep({ danger: false });
    }
  }

  function renderThermalSlipData(tx) {
    const parts = formatDateParts(tx.timestamp);
    const cardMask = (state.customer && state.customer.cardMasked) || '************0000';
    const rows = [
      [t('slip.date'), parts.date],
      [t('slip.time'), parts.time],
      [t('slip.location'), CONFIG.LOCATION],
      [t('slip.tid'), CONFIG.TERMINAL_ID],
      [t('slip.receiptNo'), tx.referenceId],
      [t('slip.cardNo'), cardMask],
      [t('slip.txnType'), tx.title],
      [t('slip.rail'), tx.rail || 'ON-US'],
      [t('slip.amount'), formatPHP(tx.amount)],
      [t('slip.fee'), formatPHP(tx.fee || 0)],
      [t('slip.availBal'), formatPHP(tx.balanceAfter)]
    ];
    if (tx.counterparty) rows.splice(8, 0, [t('slip.details'), tx.counterparty]);

    document.getElementById('thermal-slip-dl').innerHTML = rows.map(([k, v]) => `
      <div class="thermal-slip__row">
        <dt>${esc(k)}</dt>
        <dd class="tabular-nums">${esc(v)}</dd>
      </div>
    `).join('');
  }

  function syncSlipSideCopy() {
    const isHistory = state.hw.flowKind === 'history-preview';
    document.getElementById('slip-side-title').textContent = t(isHistory ? 'hw.slipHistoryTitle' : 'hw.slipTitle');
    document.getElementById('slip-side-sub').textContent = t(isHistory ? 'hw.slipHistorySub' : 'hw.slipSub');
    document.getElementById('btn-hw-slip-done').textContent = t(isHistory ? 'hw.slipBackHistory' : 'common.continue');
  }

  function runReceiptPrintStep() {
    clearHwTimers();
    const printing = document.getElementById('hw-slip-printing');
    const view = document.getElementById('hw-slip-view');
    printing.hidden = false;
    view.hidden = true;
    showScreen('hw-receipt');

    hwTimeout(() => {
      renderThermalSlipData(state.hw.tx);
      syncSlipSideCopy();
      printing.hidden = true;
      view.hidden = false;
      document.getElementById('btn-hw-slip-done').focus();
    }, CONFIG.RECEIPT_PRINT_MS);
  }

  function openHistorySlipSummary(tx) {
    clearHwTimers();
    state.hw.flowKind = 'history-preview';
    state.hw.tx = tx;
    document.getElementById('hw-slip-printing').hidden = true;
    document.getElementById('hw-slip-view').hidden = false;
    renderThermalSlipData(tx);
    syncSlipSideCopy();
    showScreen('hw-receipt');
  }

  function handleSlipContinue() {
    clearHwTimers();
    HardwareAudio.eppBeep();
    if (state.hw.flowKind === 'history-preview') {
      renderHistoryScreen();
      showScreen('history');
    } else if (state.hw.flowKind === 'withdraw') {
      runFarewellStep({ danger: false });
    } else {
      showScreen('hw-another');
    }
  }

  function startCardReturnExit() {
    clearHwTimers();
    state.hw.flowKind = 'card-return-only';
    state.hw.tx = null;
    runTakeCardStep({ beforeCash: false });
  }

  function applyFarewellCopy(opts) {
    const { danger = false, titleKey, subKey, subVars } = opts || {};
    const box = document.getElementById('hw-farewell-box');
    box.dataset.variant = danger ? 'danger' : 'ok';
    document.getElementById('hw-farewell-title').textContent = titleKey ? t(titleKey) : t('hw.farewellTitle');
    const subEl = document.getElementById('hw-farewell-sub');
    subEl.textContent = subKey ? t(subKey, subVars) : 'THE FUTURE OF FINANCE';
    subEl.classList.toggle('farewell-tagline', !danger && !subKey);
  }

  function runFarewellStep({ danger = false, titleKey, subKey, subVars, holdMs = CONFIG.FAREWELL_MS } = {}) {
    clearHwTimers();
    clearIdleTimers();
    state.authenticated = false;
    state.hw.farewellOpts = { danger, titleKey, subKey, subVars };
    applyFarewellCopy(state.hw.farewellOpts);
    showScreen('hw-farewell');

    hwTimeout(() => {
      showScreen('attract');
    }, holdMs);
  }

  // Privacy toggle, language & clock
  function syncPrivacyButtons() {
    const label = t(state.privacyMasked ? 'privacy.show' : 'privacy.hide');
    document.querySelectorAll('.privacy-label').forEach((el) => { el.textContent = label; });
  }

  function togglePrivacy() {
    state.privacyMasked = !state.privacyMasked;
    HardwareAudio.eppBeep();
    syncPrivacyButtons();
    if (state.screen === 'history') renderHistoryScreen();
  }

  function updateTopbarClock() {
    const dateEl = document.getElementById('topbar-date');
    const clockEl = document.getElementById('topbar-clock');
    if (!dateEl || !clockEl) return;
    const now = new Date();
    dateEl.textContent = formatShortDate(now);
    clockEl.textContent = now.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  function setLanguage(lang) {
    state.lang = lang === 'fil' ? 'fil' : 'en';
    document.documentElement.lang = state.lang === 'fil' ? 'tl' : 'en';
    document.querySelectorAll('#topbar-lang-switch [data-lang]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang));
    });
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.placeholder = t(el.dataset.i18nPlaceholder);
    });
    syncPrivacyButtons();
    updateTopbarClock();

    // Refresh active dynamic views immediately
    if (state.screen === 'pin') {
      service.auth.getStatus().then((auth) => {
        if (state.screen === 'pin') {
          updatePinBlockState(auth);
          renderPinSlots();
        }
      });
    } else if (state.screen === 'menu' && state.customer) {
      renderMainMenu();
    } else if (state.screen === 'withdraw' && state.accounts.length) {
      updateWithdrawPreview();
      if (!document.getElementById('withdraw-step-confirm').hidden) openWithdrawConfirm();
    } else if (state.screen === 'deposit' && state.accounts.length) {
      updateCamBinUI();
      if (!document.getElementById('cam-step-verify').hidden) renderCamVerifySummary();
    } else if (state.screen === 'transfer') {
      renderInstitutionGrid();
      selectInstitution(state.tInstId);
      if (!document.getElementById('transfer-step-confirm').hidden && state.tDraft) {
        const railInfo = CONFIG.RAILS[state.tDraft.rail];
        const railTag = state.tDraft.rail === 'internal' ? t('transfer.railInstant') : state.tDraft.rail === 'instapay' ? t('transfer.railRealTime') : t('transfer.railBatch');
        const settleKey = state.tDraft.rail === 'internal' ? 'transfer.settleInternal' : state.tDraft.rail === 'instapay' ? 'transfer.settleInstapay' : 'transfer.settlePesonet';
        document.getElementById('t-confirm-rail').textContent = `${railInfo.name} · ${railTag}`;
        document.getElementById('t-confirm-settle').textContent = t(settleKey);
        document.getElementById('t-payee-title').textContent = state.tDraft.rail === 'internal' ? t('transfer.payeeTitleInternal') : t('transfer.payeeTitleExternal');
        if (state.tDraft.payeeResult) {
          document.getElementById('t-payee-desc').textContent = t(state.tDraft.payeeResult.descKey, state.tDraft.payeeResult.descVars);
        }
      }
    } else if (state.screen === 'bills') {
      renderBillerGrid();
      selectBiller(state.bId);
    } else if (state.screen === 'balance' && state.accounts.length) {
      renderBalanceScreen();
    } else if (state.screen === 'history' && state.accounts.length) {
      renderHistoryScreen();
    } else if (state.screen === 'change-pin') {
      renderChangePinSlots();
    } else if (state.screen === 'hw-processing') {
      document.getElementById('hw-proc-title').textContent = t(state.hw.procKey || 'hw.procDefault');
    } else if (state.screen === 'hw-receipt-choice') {
      document.getElementById('hw-receipt-timer-note').textContent = t('hw.rcptTimer', { secs: Math.max(0, state.hw.rcptSecs) });
    } else if (state.screen === 'hw-take-card') {
      document.getElementById('hw-card-headline').textContent = t('hw.takeCardTitle');
      document.getElementById('hw-card-sub').textContent = state.hw.cardUrgent
        ? t('hw.takeCardUrgent')
        : state.hw.cardBeforeCash ? t('hw.takeCardBeforeCash') : t('hw.takeCardExit');
    } else if (state.screen === 'hw-counting' && state.hw.tx) {
      document.getElementById('hw-count-breakdown').textContent = formatBillBreakdownLabel(state.hw.tx);
    } else if (state.screen === 'hw-take-cash' && state.hw.tx) {
      document.getElementById('hw-cash-headline').textContent = t('hw.takeCashTitle');
      document.getElementById('hw-cash-notes').textContent = state.hw.cashUrgent ? t('hw.takeCashUrgent') : formatBillBreakdownLabel(state.hw.tx);
    } else if (state.screen === 'hw-receipt' && state.hw.tx) {
      renderThermalSlipData(state.hw.tx);
      syncSlipSideCopy();
    } else if (state.screen === 'hw-farewell') {
      applyFarewellCopy(state.hw.farewellOpts);
    }
  }

  function startTopbarClock() {
    updateTopbarClock();
    window.setInterval(updateTopbarClock, 15000);
  }

  // Event bindings & init
  function bindEvents() {
    document.addEventListener('pointerdown', () => {
      if (state.authenticated && IDLE_ELIGIBLE_SCREENS.has(state.screen) && !state.idleModalOpen) {
        resetSilentIdleWatch();
      }
    });

    document.getElementById('screen-attract').addEventListener('click', startCardInsertion);

    document.querySelectorAll('[data-choose-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        HardwareAudio.eppBeep();
        setLanguage(btn.dataset.chooseLang);
        openPinScreen();
      });
    });
    document.getElementById('btn-lang-cancel').addEventListener('click', startCardReturnExit);

    document.querySelectorAll('#topbar-lang-switch [data-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        HardwareAudio.eppBeep();
        setLanguage(b.dataset.lang);
      });
    });

    document.getElementById('btn-blocked-home').addEventListener('click', async () => {
      await service.auth.resetBlock();
      showScreen('attract');
    });

    document.querySelectorAll('[data-nav]').forEach((b) => {
      b.addEventListener('click', async () => {
        HardwareAudio.eppBeep();
        const dest = b.dataset.nav;
        if (dest === 'withdraw') await openWithdrawScreen();
        else if (dest === 'deposit') await openDepositScreen(false);
        else if (dest === 'transfer') await openTransferScreen();
        else if (dest === 'bills') await openBillsScreen();
        else if (dest === 'balance') { await renderBalanceScreen(); showScreen('balance'); }
        else if (dest === 'history') { await renderHistoryScreen(); showScreen('history'); }
        else if (dest === 'change-pin') openChangePinScreen();
      });
    });
    document.querySelectorAll('[data-back="menu"]').forEach((b) => {
      b.addEventListener('click', async () => {
        HardwareAudio.eppBeep();
        await renderMainMenu();
        showScreen('menu');
      });
    });
    document.getElementById('btn-menu-exit').addEventListener('click', startCardReturnExit);

    document.querySelectorAll('[data-toggle-privacy]').forEach((b) => b.addEventListener('click', togglePrivacy));

    // Withdraw
    document.getElementById('withdraw-acct-select').addEventListener('change', updateWithdrawPreview);
    document.querySelectorAll('[data-w-mix]').forEach((b) => {
      b.addEventListener('click', () => {
        state.wMix = b.dataset.wMix;
        HardwareAudio.eppBeep();
        syncWithdrawMixUI();
        updateWithdrawPreview();
      });
    });
    document.getElementById('withdraw-presets').addEventListener('click', (e) => {
      const b = e.target.closest('[data-w-preset]');
      if (!b) return;
      HardwareAudio.eppBeep();
      const input = document.getElementById('withdraw-custom-input');
      if (b.dataset.wPreset === 'other') {
        state.wAmount = 0;
        input.value = '';
        input.focus();
      } else {
        state.wAmount = Number(b.dataset.wPreset);
        input.value = String(state.wAmount);
      }
      updateWithdrawPreview();
    });
    document.getElementById('withdraw-custom-input').addEventListener('input', (e) => {
      const d = e.target.value.replace(/\D/g, '').slice(0, 6);
      e.target.value = d;
      state.wAmount = d ? Number(d) : 0;
      updateWithdrawPreview();
    });
    document.getElementById('btn-w-clear').addEventListener('click', () => {
      state.wAmount = 0;
      document.getElementById('withdraw-custom-input').value = '';
      HardwareAudio.eppBeep();
      updateWithdrawPreview();
    });
    document.getElementById('withdraw-numpad').addEventListener('click', (e) => {
      const k = e.target.closest('[data-w-key]');
      if (!k) return;
      HardwareAudio.eppBeep();
      const input = document.getElementById('withdraw-custom-input');
      let d = input.value.replace(/\D/g, '');
      d = k.dataset.wKey === 'back' ? d.slice(0, -1) : (d + k.dataset.wKey).replace(/^0+/, '').slice(0, 6);
      input.value = d;
      state.wAmount = d ? Number(d) : 0;
      updateWithdrawPreview();
    });
    document.getElementById('btn-w-continue').addEventListener('click', () => { HardwareAudio.eppBeep(); openWithdrawConfirm(); });
    document.getElementById('btn-w-cancel-confirm').addEventListener('click', () => {
      document.getElementById('withdraw-step-entry').hidden = false;
      document.getElementById('withdraw-step-confirm').hidden = true;
    });
    document.getElementById('btn-w-proceed').addEventListener('click', startWithdrawalHardwareSequence);

    // Deposit
    document.getElementById('cam-acct-select').addEventListener('change', updateCamBinUI);
    document.querySelectorAll('[data-cam-add]').forEach((b) => {
      b.addEventListener('click', () => {
        const denom = Number(b.dataset.camAdd);
        const delta = Number(b.dataset.camDelta);
        state.camCounts[denom] = Math.max(0, state.camCounts[denom] + delta);
        HardwareAudio.eppBeep();
        updateCamBinUI();
      });
    });
    document.querySelectorAll('[data-cam-bundle]').forEach((b) => {
      b.addEventListener('click', () => {
        const amt = Number(b.dataset.camBundle);
        state.camCounts[1000] += Math.floor(amt / 1000);
        HardwareAudio.eppBeep();
        updateCamBinUI();
      });
    });
    document.getElementById('btn-cam-clear').addEventListener('click', () => {
      state.camCounts = { 1000: 0, 500: 0, 100: 0 };
      HardwareAudio.eppBeep();
      updateCamBinUI();
    });
    document.getElementById('btn-cam-count').addEventListener('click', runCamCountingSequence);
    document.getElementById('btn-cam-add-more').addEventListener('click', () => openDepositScreen(true));
    document.getElementById('btn-cam-return').addEventListener('click', async () => {
      state.camCounts = { 1000: 0, 500: 0, 100: 0 };
      showToast(t('cam.toastReturned'));
      await renderMainMenu();
      showScreen('menu');
    });
    document.getElementById('btn-cam-confirm').addEventListener('click', () => {
      const snapshot = { ...state.camCounts };
      state.camCounts = { 1000: 0, 500: 0, 100: 0 };
      startNonWithdrawalHardwareSequence('hw.procDeposit', () => service.commitDeposit({ accountId: state.activeAccountId, counts: snapshot }));
    });

    // Fund transfer
    document.getElementById('transfer-search').addEventListener('input', (e) => { state.tSearch = e.target.value; renderInstitutionGrid(); });
    document.getElementById('transfer-cat-row').addEventListener('click', (e) => {
      const b = e.target.closest('[data-inst-cat]');
      if (!b) return;
      state.tCat = b.dataset.instCat;
      document.querySelectorAll('#transfer-cat-row .chip-btn').forEach((c) => c.classList.toggle('is-active', c === b));
      renderInstitutionGrid();
    });
    document.getElementById('transfer-rail-grid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-rail]');
      if (!b || b.disabled) return;
      HardwareAudio.eppBeep();
      selectTransferRail(b.dataset.rail);
    });
    document.getElementById('btn-transfer-review').addEventListener('click', openTransferReview);
    document.getElementById('btn-transfer-back').addEventListener('click', () => {
      document.getElementById('transfer-step-entry').hidden = false;
      document.getElementById('transfer-step-confirm').hidden = true;
    });
    document.getElementById('btn-transfer-authorize').addEventListener('click', () => {
      if (!state.tDraft) return;
      const draft = { ...state.tDraft };
      state.tDraft = null;
      startNonWithdrawalHardwareSequence('hw.procTransfer', () => service.commitTransfer(draft));
    });

    // Pay bills
    document.getElementById('bills-search').addEventListener('input', (e) => { state.bSearch = e.target.value; renderBillerGrid(); });
    document.getElementById('bills-cat-row').addEventListener('click', (e) => {
      const b = e.target.closest('[data-biller-cat]');
      if (!b) return;
      state.bCat = b.dataset.billerCat;
      document.querySelectorAll('#bills-cat-row .chip-btn').forEach((c) => c.classList.toggle('is-active', c === b));
      renderBillerGrid();
    });
    document.getElementById('btn-bills-review').addEventListener('click', openBillsReview);
    document.getElementById('btn-bills-back').addEventListener('click', () => {
      document.getElementById('bills-step-entry').hidden = false;
      document.getElementById('bills-step-confirm').hidden = true;
    });
    document.getElementById('btn-bills-authorize').addEventListener('click', () => {
      if (!state.bDraft) return;
      const draft = { ...state.bDraft };
      state.bDraft = null;
      startNonWithdrawalHardwareSequence('hw.procBill', () => service.commitBill(draft));
    });

    // Balance, history & change PIN
    document.getElementById('btn-request-bal-slip').addEventListener('click', async () => {
      state.hw.flowKind = 'balance-slip';
      state.hw.tx = await service.createBalanceSlip(state.activeAccountId);
      runReceiptPrintStep();
    });
    document.getElementById('history-type-row').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tx-type]');
      if (!b) return;
      state.hType = b.dataset.txType;
      document.querySelectorAll('#history-type-row .chip-btn').forEach((c) => c.classList.toggle('is-active', c === b));
      renderHistoryScreen();
    });
    document.getElementById('history-acct-filter').addEventListener('change', (e) => { state.hAcct = e.target.value; renderHistoryScreen(); });
    document.getElementById('history-sort').addEventListener('change', (e) => { state.hSort = e.target.value; renderHistoryScreen(); });
    document.getElementById('history-search').addEventListener('input', (e) => { state.hSearch = e.target.value; renderHistoryScreen(); });

    document.getElementById('cp-fields').addEventListener('click', (e) => {
      const row = e.target.closest('[data-cp-field]');
      if (!row) return;
      state.cpActive = row.dataset.cpField;
      HardwareAudio.eppBeep();
      renderChangePinSlots();
      focusChangePinNativeInput(state.cpActive);
    });
    document.getElementById('cp-fields').addEventListener('keydown', (e) => {
      const row = e.target.closest('[data-cp-field]');
      if (!row) return;
      if (e.key === ' ') {
        e.preventDefault();
        state.cpActive = row.dataset.cpField;
        renderChangePinSlots();
        focusChangePinNativeInput(state.cpActive);
      }
    });
    document.querySelectorAll('.cp-native-input').forEach((inp) => {
      const field = inp.dataset.cpInput;
      inp.addEventListener('focus', () => {
        if (state.screen === 'change-pin' && state.cpActive !== field) {
          state.cpActive = field;
          renderChangePinSlots();
        }
      });
      inp.addEventListener('input', () => {
        if (state.screen !== 'change-pin') { inp.value = ''; return; }
        const idx = CP_FIELD_ORDER.indexOf(field);
        const digits = inp.value.replace(/\D/g, '').slice(0, 4);
        if (inp.value !== digits) inp.value = digits;
        if (digits !== state.cpValues[field]) {
          if (digits.length > state.cpValues[field].length) {
            document.getElementById('cp-error-banner').hidden = true;
          }
          state.cpActive = field;
          state.cpValues[field] = digits;
          HardwareAudio.eppBeep();
          if (digits.length === 4 && idx < CP_FIELD_ORDER.length - 1) {
            state.cpActive = CP_FIELD_ORDER[idx + 1];
            renderChangePinSlots();
            focusChangePinNativeInput(state.cpActive);
          } else {
            renderChangePinSlots();
          }
        }
      });
      inp.addEventListener('keydown', (e) => {
        if (state.screen !== 'change-pin') return;
        const idx = CP_FIELD_ORDER.indexOf(field);
        if (e.key === 'Backspace' && inp.value.length === 0 && idx > 0) {
          e.preventDefault();
          e.stopPropagation();
          const prevField = CP_FIELD_ORDER[idx - 1];
          state.cpActive = prevField;
          state.cpValues[prevField] = state.cpValues[prevField].slice(0, -1);
          HardwareAudio.eppBeep();
          renderChangePinSlots();
          focusChangePinNativeInput(prevField);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          const allReady = CP_FIELD_ORDER.every((f) => state.cpValues[f].length === 4);
          if (!allReady && state.cpValues[field].length === 4 && idx < CP_FIELD_ORDER.length - 1) {
            state.cpActive = CP_FIELD_ORDER[idx + 1];
            HardwareAudio.eppBeep();
            renderChangePinSlots();
            focusChangePinNativeInput(state.cpActive);
          } else {
            submitChangePin();
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          if (state.cpValues[field].length > 0) {
            state.cpValues[field] = '';
            HardwareAudio.eppBeep();
            renderChangePinSlots();
          } else if (CP_FIELD_ORDER.some((f) => state.cpValues[f].length > 0)) {
            state.cpActive = 'current';
            state.cpValues = { current: '', next: '', confirm: '' };
            HardwareAudio.eppBeep();
            renderChangePinSlots();
            focusChangePinNativeInput('current');
          } else {
            blurChangePinNativeInputs();
            renderMainMenu().then(() => showScreen('menu'));
          }
        }
      });
    });
    document.getElementById('btn-cp-clear').addEventListener('click', () => {
      state.cpActive = 'current';
      state.cpValues = { current: '', next: '', confirm: '' };
      document.getElementById('cp-error-banner').hidden = true;
      HardwareAudio.eppBeep();
      renderChangePinSlots();
    });
    document.getElementById('btn-cp-submit').addEventListener('click', submitChangePin);

    // Hardware sequence controls
    document.getElementById('btn-hw-receipt-yes').addEventListener('click', () => handleReceiptChoice(true));
    document.getElementById('btn-hw-receipt-no').addEventListener('click', () => handleReceiptChoice(false));
    document.getElementById('screen-hw-take-card').addEventListener('click', handleCardTaken);
    document.getElementById('btn-hw-took-cash').addEventListener('click', handleCashTaken);
    document.getElementById('btn-hw-slip-done').addEventListener('click', handleSlipContinue);
    document.getElementById('btn-hw-another-yes').addEventListener('click', async () => {
      HardwareAudio.eppBeep();
      await renderMainMenu();
      showScreen('menu');
    });
    document.getElementById('btn-hw-another-no').addEventListener('click', startCardReturnExit);
    document.getElementById('screen-hw-farewell').addEventListener('click', () => {
      clearHwTimers();
      showScreen('attract');
    });

    // Inactivity modal
    document.getElementById('btn-idle-yes').addEventListener('click', () => { HardwareAudio.eppBeep(); closeIdleTimeoutModal(true); });
    document.getElementById('btn-idle-no').addEventListener('click', () => { closeIdleTimeoutModal(false); startCardReturnExit(); });

    // PIN screen native mobile numeric input & slot tap trigger
    const pinSlotsEl = document.getElementById('pin-slots');
    const pinNativeInput = document.getElementById('pin-native-input');
    pinSlotsEl.addEventListener('click', () => {
      focusPinNativeInput();
    });
    pinSlotsEl.addEventListener('keydown', (e) => {
      if (e.key === ' ' || (e.key === 'Enter' && state.pinInput.length < 4)) {
        e.preventDefault();
        focusPinNativeInput();
      }
    });
    pinNativeInput.addEventListener('input', () => {
      if (state.screen !== 'pin' || !document.getElementById('pin-blocked-panel').hidden) {
        pinNativeInput.value = '';
        return;
      }
      const digits = pinNativeInput.value.replace(/\D/g, '').slice(0, 4);
      if (pinNativeInput.value !== digits) pinNativeInput.value = digits;
      if (digits !== state.pinInput) {
        if (digits.length > state.pinInput.length) {
          document.getElementById('pin-error-banner').hidden = true;
        }
        state.pinInput = digits;
        HardwareAudio.eppBeep();
        renderPinSlots();
      }
    });
    pinNativeInput.addEventListener('keydown', (e) => {
      if (state.screen !== 'pin' || !document.getElementById('pin-blocked-panel').hidden) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (state.pinInput.length === 4) submitPhysicalPin();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (state.pinInput.length > 0) {
          state.pinInput = '';
          HardwareAudio.eppBeep();
          renderPinSlots();
        } else {
          pinNativeInput.blur();
          startCardReturnExit();
        }
      }
    });

    // Physical keyboard input
    document.addEventListener('keydown', (e) => {
      if (state.authenticated && IDLE_ELIGIBLE_SCREENS.has(state.screen) && !state.idleModalOpen) {
        resetSilentIdleWatch();
      }
      if (state.idleModalOpen) {
        if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); closeIdleTimeoutModal(true); }
        return;
      }
      if (state.screen === 'attract' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startCardInsertion();
        return;
      }
      if (state.screen === 'hw-take-card' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleCardTaken();
        return;
      }
      if (state.screen === 'hw-take-cash' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleCashTaken();
        return;
      }
      if (state.screen === 'pin') {
        if (!document.getElementById('pin-blocked-panel').hidden) return;
        if (e.target === pinNativeInput) return;
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          if (state.pinInput.length < 4) {
            document.getElementById('pin-error-banner').hidden = true;
            state.pinInput += e.key;
            HardwareAudio.eppBeep();
            renderPinSlots();
          }
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          if (state.pinInput.length) {
            state.pinInput = state.pinInput.slice(0, -1);
            HardwareAudio.eppBeep();
            renderPinSlots();
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (state.pinInput.length === 4) submitPhysicalPin();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          if (state.pinInput.length > 0) {
            state.pinInput = '';
            HardwareAudio.eppBeep();
            renderPinSlots();
          } else {
            startCardReturnExit();
          }
        }
      }
      if (state.screen === 'change-pin') {
        if (e.target && e.target.classList && e.target.classList.contains('cp-native-input')) return;
        const idx = CP_FIELD_ORDER.indexOf(state.cpActive);
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          const cur = state.cpValues[state.cpActive];
          if (cur.length < 4) {
            document.getElementById('cp-error-banner').hidden = true;
            state.cpValues[state.cpActive] = cur + e.key;
            HardwareAudio.eppBeep();
            if (state.cpValues[state.cpActive].length === 4 && idx < CP_FIELD_ORDER.length - 1) {
              state.cpActive = CP_FIELD_ORDER[idx + 1];
            }
            renderChangePinSlots();
          }
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          const cur = state.cpValues[state.cpActive];
          if (cur.length > 0) {
            state.cpValues[state.cpActive] = cur.slice(0, -1);
            HardwareAudio.eppBeep();
            renderChangePinSlots();
          } else if (idx > 0) {
            state.cpActive = CP_FIELD_ORDER[idx - 1];
            state.cpValues[state.cpActive] = state.cpValues[state.cpActive].slice(0, -1);
            HardwareAudio.eppBeep();
            renderChangePinSlots();
          }
        } else if (e.key === 'Enter') {
          if (document.activeElement && document.activeElement.matches('[data-back="menu"], #btn-cp-clear')) return;
          e.preventDefault();
          const allReady = CP_FIELD_ORDER.every((f) => state.cpValues[f].length === 4);
          if (!allReady && state.cpValues[state.cpActive].length === 4 && idx < CP_FIELD_ORDER.length - 1) {
            state.cpActive = CP_FIELD_ORDER[idx + 1];
            HardwareAudio.eppBeep();
            renderChangePinSlots();
          } else {
            submitChangePin();
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          if (state.cpValues[state.cpActive].length > 0) {
            state.cpValues[state.cpActive] = '';
            HardwareAudio.eppBeep();
            renderChangePinSlots();
          } else if (CP_FIELD_ORDER.some((f) => state.cpValues[f].length > 0)) {
            state.cpActive = 'current';
            state.cpValues = { current: '', next: '', confirm: '' };
            HardwareAudio.eppBeep();
            renderChangePinSlots();
          } else {
            renderMainMenu().then(() => showScreen('menu'));
          }
        }
      }
    });
  }

  function init() {
    updateStageScale();
    window.addEventListener('resize', updateStageScale);
    window.addEventListener('orientationchange', updateStageScale);
    window.addEventListener('load', updateStageScale);
    startTopbarClock();
    bindEvents();
    syncPrivacyButtons();
    showScreen('attract');

    window.__quantumAtm = {
      showSlide,
      triggerIdleModal: openIdleTimeoutModal
    };
  }

  document.addEventListener('DOMContentLoaded', init);
})();
