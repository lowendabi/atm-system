// Quantum Bank ATM controller
(function () {
  'use strict';

  const CONFIG = Object.freeze({
    DATA_MODE: 'localStorage', // Change to 'sqlServerApi' for backend REST integration
    API_BASE_URL: '/api/v1',
    STORAGE_KEY: 'quantum_bank_atm_state_v3',
    TERMINAL_ID: '5628482',
    LOCATION: 'BGC TAGUIG',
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
    { id: 'meralco', name: 'Meralco', short: 'Meralco', category: 'utilities', logoPath: 'assets/logos/meralco.svg', refLabel: 'Customer Account Number (CAN)', minLen: 10, maxLen: 10, fee: 0, note: 'Posts within 24 hours' },
    { id: 'maynilad', name: 'Maynilad', short: 'Maynilad', category: 'utilities', logoPath: 'assets/logos/maynilad.svg', refLabel: 'Contract Account Number', minLen: 8, maxLen: 8, fee: 0, note: 'Posts next banking day' },
    { id: 'manila-water', name: 'Manila Water', short: 'MWCI', category: 'utilities', logoPath: 'assets/logos/manila-water.svg', refLabel: 'Contract Account Number', minLen: 8, maxLen: 8, fee: 0, note: 'Posts next banking day' },
    { id: 'pldt', name: 'PLDT', short: 'PLDT', category: 'telecom', logoPath: 'assets/logos/pldt.svg', refLabel: 'PLDT Account Number', minLen: 10, maxLen: 10, fee: 0, note: 'Real-time posting' },
    { id: 'globe', name: 'Globe Telecom', short: 'Globe', category: 'telecom', logoPath: 'assets/logos/globe.svg', refLabel: 'Globe Account / Mobile Number', minLen: 9, maxLen: 11, fee: 0, note: 'Real-time posting' },
    { id: 'converge-ict', name: 'Converge ICT', short: 'Converge', category: 'telecom', logoPath: 'assets/logos/converge-ict.svg', refLabel: 'Converge Account Number', minLen: 10, maxLen: 13, fee: 0, note: 'Posts within 24 hours' },
    { id: 'sss', name: 'SSS', short: 'SSS', category: 'government', logoPath: 'assets/logos/sss.svg', refLabel: 'Payment Reference Number (PRN)', minLen: 10, maxLen: 16, alphanumeric: true, fee: 10, note: 'Real-time PRN posting · ₱10 fee' },
    { id: 'pag-ibig', name: 'Pag-IBIG Fund', short: 'Pag-IBIG', category: 'government', logoPath: 'assets/logos/pag-ibig.svg', refLabel: 'Pag-IBIG MID / RTN Number', minLen: 12, maxLen: 12, fee: 5, note: 'Posts in 2 banking days · ₱5 fee' },
    { id: 'philhealth', name: 'PhilHealth', short: 'PhilHealth', category: 'government', logoPath: 'assets/logos/philhealth.svg', refLabel: 'PhilHealth PIN / SPA', minLen: 12, maxLen: 14, fee: 5, note: 'Posts in 2 banking days · ₱5 fee' }
  ]);

  // Bilingual UI strings (EN / FIL)
  const I18N = {
    en: {
      'a11y.skip': 'Skip to ATM screen',
      'pin.title': 'Enter your 4-digit PIN using the physical keypad.',
      'pin.cover': 'Always cover the keypad with your hand.',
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
      'withdraw.title': 'Withdraw Cash',
      'withdraw.subtitle': 'Multiples of ₱100 · Max ₱20,000 per withdrawal · Max 40 bills · ₱50,000 daily limit.',
      'withdraw.other': 'Other Amount',
      'withdraw.customLabel': 'Other Amount (PHP)',
      'withdraw.amount': 'Withdrawal Amount',
      'withdraw.bills': 'Estimated Bills',
      'withdraw.dailyLeft': 'Remaining Daily Limit',
      'withdraw.acquirerFee': 'BSP Acquirer Fee',
      'withdraw.confirmTitle': 'Confirm Cash Withdrawal',
      'withdraw.totalDebit': 'Total Debit',
      'withdraw.proceed': 'Proceed with Withdrawal',
      'cam.title': 'Deposit Cash',
      'cam.reminder': 'Insert flat, unfolded ₱100, ₱500, or ₱1,000 bills (max 100 bills). Remove clips or staples. This machine does not dispense change — please insert the exact amount.',
      'cam.destAcct': 'Destination Account',
      'cam.addNotes': 'Insert Bills into Cash Bin',
      'transfer.title': 'Fund Transfer',
      'bills.title': 'Pay Bills',
      'balance.title': 'Balance Inquiry',
      'history.title': 'Transaction History',
      'changePin.title': 'Change PIN',
      'changePin.subtitle': 'Enter your current PIN and choose a new 4-digit PIN using the physical keypad.',
      'changePin.current': 'Current 4-Digit PIN',
      'changePin.next': 'New 4-Digit PIN',
      'changePin.confirm': 'Confirm New 4-Digit PIN',
      'changePin.submit': 'Update PIN',
      'changePin.updating': 'Updating your PIN...',
      'changePin.success': 'PIN updated successfully.',
      'changePin.errIncomplete': 'Please complete all three 4-digit PIN fields.',
      'changePin.errCurrent': 'Current PIN is incorrect.',
      'changePin.errSame': 'New PIN must be different from your current PIN.',
      'changePin.errMismatch': 'New PIN and confirmation do not match.',
      'changePin.errInUse': 'That PIN is unavailable. Please choose a different 4-digit PIN.',
      'hw.cardPrompt': 'Click anywhere on the screen once you have removed your card.'
    },
    fil: {
      'a11y.skip': 'Lumaktaw sa ATM screen',
      'pin.title': 'Ilagay ang iyong 4-digit PIN gamit ang pisikal na keypad.',
      'pin.cover': 'Laging takpan ng kamay ang keypad.',
      'pin.blockedTitle': 'Pansamantalang Na-block ang Card',
      'pin.blockedDesc': 'Tatlong sunod-sunod na maling PIN ang nailagay. Para sa iyong seguridad, pansamantalang na-block ang card. Tumawag sa 24-hour hotline (02) 8888-7200 o bumisita sa branch.',
      'pin.returnHome': 'Bumalik sa Simula',
      'menu.title': 'Pumili ng Transaksyon',
      'menu.withdraw': 'Mag-withdraw ng Cash',
      'menu.deposit': 'Mag-deposit ng Cash',
      'menu.balance': 'Tingnan ang Balanse',
      'menu.transfer': 'Magpadala ng Pera',
      'menu.bills': 'Magbayad ng Bills',
      'menu.history': 'Kasaysayan ng Transaksyon',
      'menu.changePin': 'Palitan ang PIN',
      'menu.exit': 'Lumabas / Kunin ang Card',
      'common.mainMenu': 'Pangunahing Menu',
      'common.account': 'Account',
      'common.clear': 'Burahin',
      'common.continue': 'Magpatuloy',
      'common.cancel': 'Kanselahin',
      'withdraw.title': 'Mag-withdraw ng Cash',
      'withdraw.subtitle': 'Multiple ng ₱100 · Max ₱20,000 bawat withdraw · Max 40 papel · ₱50,000 arawang limit.',
      'withdraw.other': 'Ibang Halaga',
      'withdraw.customLabel': 'Ibang Halaga (PHP)',
      'withdraw.amount': 'Halagang Iwi-withdraw',
      'withdraw.bills': 'Bilang ng Perang Papel',
      'withdraw.dailyLeft': 'Natitirang Arawang Limit',
      'withdraw.acquirerFee': 'BSP Acquirer Fee',
      'withdraw.confirmTitle': 'Kumpirmahin ang Cash Withdrawal',
      'withdraw.totalDebit': 'Kabuuang Ibawas',
      'withdraw.proceed': 'Ituloy ang Withdrawal',
      'cam.title': 'Mag-deposit ng Cash',
      'cam.reminder': 'Maglagay ng patag na ₱100, ₱500, o ₱1,000 na papel (max 100 papel). Alisin ang clip o staple. Hindi nagsusukli ang makina — ilagay ang eksaktong halaga.',
      'cam.destAcct': 'Paglalagyan na Account',
      'cam.addNotes': 'Maglagay ng Perang Papel sa Cash Bin',
      'transfer.title': 'Magpadala ng Pera',
      'bills.title': 'Magbayad ng Bills',
      'balance.title': 'Pagsusuri ng Balanse',
      'history.title': 'Kasaysayan ng Transaksyon',
      'changePin.title': 'Palitan ang PIN',
      'changePin.subtitle': 'Ilagay ang kasalukuyang PIN at pumili ng bagong 4-digit PIN gamit ang pisikal na keypad.',
      'changePin.current': 'Kasalukuyang 4-Digit PIN',
      'changePin.next': 'Bagong 4-Digit PIN',
      'changePin.confirm': 'Kumpirmahin ang Bagong PIN',
      'changePin.submit': 'I-save ang Bagong PIN',
      'changePin.updating': 'Pinapalitan ang iyong PIN...',
      'changePin.success': 'Matagumpay na napalitan ang iyong PIN.',
      'changePin.errIncomplete': 'Kumpletuhin ang tatlong 4-digit PIN fields.',
      'changePin.errCurrent': 'Mali ang kasalukuyang PIN.',
      'changePin.errSame': 'Dapat iba ang bagong PIN sa kasalukuyang PIN.',
      'changePin.errMismatch': 'Hindi magkatugma ang bagong PIN at kumpirmasyon.',
      'changePin.errInUse': 'Hindi magagamit ang PIN na iyan. Pumili ng ibang 4-digit PIN.',
      'hw.cardPrompt': 'Pindutin kahit saan sa screen kapag nakuha mo na ang iyong card.'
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
        { id: `TX-${uid}014`, referenceId: ref('20261222', '90481'), accountId: sav.id, type: 'withdraw', direction: 'debit', amount: w1, fee: 0, totalAmount: s1.total, balanceBefore: s1.before, balanceAfter: s1.after, title: 'CASH WITHDRAWAL', channel: 'TID 5628482 · BGC TAGUIG', rail: 'ON-US', counterparty: `${Math.floor(w1 / 1000)} × ₱1,000`, status: 'APPROVED', timestamp: '2026-12-22T17:42:10+08:00' },
        { id: `TX-${uid}013`, referenceId: ref('20261222', '88310'), accountId: sav.id, type: 'transfer', direction: 'debit', amount: t1, fee: 15, totalAmount: s2.total, balanceBefore: s2.before, balanceAfter: s2.after, title: 'INSTAPAY TO BPI', channel: 'INSTAPAY 24/7', rail: 'InstaPay', counterparty: profile.contacts[0], status: 'APPROVED', timestamp: '2026-12-22T11:18:45+08:00' },
        { id: `TX-${uid}012`, referenceId: ref('20261221', '77152'), accountId: sav.id, type: 'bill', direction: 'debit', amount: 4862.50, fee: 0, totalAmount: s3.total, balanceBefore: s3.before, balanceAfter: s3.after, title: 'BILLS — MERALCO', channel: `CAN ••••${profile.bills.meralco.slice(-4)}`, rail: 'Bills Hub', counterparty: `Meralco (${profile.bills.meralco})`, status: 'APPROVED', timestamp: '2026-12-21T19:05:22+08:00' },
        { id: `TX-${uid}011`, referenceId: ref('20261220', '65421'), accountId: chk.id, type: 'deposit', direction: 'credit', amount: d1, fee: 0, totalAmount: c1.total, balanceBefore: c1.before, balanceAfter: c1.after, title: 'CASH DEPOSIT', channel: 'TID 5628482 · BGC TAGUIG', rail: 'ATM DEPOSIT', counterparty: `${Math.floor(d1 / 1000)} × ₱1,000`, status: 'APPROVED', timestamp: '2026-12-20T15:30:04+08:00' },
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
            desc: `Quantum Bank account verified (${match.account.label}).`,
            resolvedName: match.user.customer.fullName
          };
        }
        return {
          alias: `${maskName(recipientName)} (••••${recipientAccount.slice(-4)})`,
          desc: 'Quantum Bank account format verified via Quantum Internal.'
        };
      }

      return {
        alias: `${maskName(recipientName)} (••••${recipientAccount.slice(-4)})`,
        desc: `${inst.name} directory format verified via ${CONFIG.RAILS[rail].name}.`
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

  function formatDateParts(iso) {
    const d = new Date(iso);
    return {
      date: d.toLocaleDateString('en-PH', { year: 'numeric', month: '2-digit', day: '2-digit' }),
      time: d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
      short: d.toLocaleString('en-PH', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })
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
      returnTarget: 'menu'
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

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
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
      pill.textContent = state.lang === 'fil'
        ? `${rem} sa ${CONFIG.MAX_PIN_ATTEMPTS} natitirang pagsubok`
        : `${rem} of ${CONFIG.MAX_PIN_ATTEMPTS} attempts remaining`;
      pill.className = `pill tabular-nums ${rem === 1 ? 'pill--danger' : rem === 2 ? 'pill--warn' : 'pill--neutral'}`;
    }
  }

  function renderPinSlots() {
    const slots = document.querySelectorAll('#pin-slots .pin-slot');
    slots.forEach((s, i) => {
      s.classList.toggle('is-filled', i < state.pinInput.length);
      s.classList.toggle('is-active', i === state.pinInput.length);
    });
    document.getElementById('pin-slots').setAttribute('aria-label', `${state.pinInput.length} of 4 PIN digits entered`);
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
      document.getElementById('pin-error-text').textContent = state.lang === 'fil'
        ? `Maling PIN. ${res.remaining} pagsubok na lang.`
        : `Incorrect PIN. ${res.remaining} attempt(s) remaining.`;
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
    document.getElementById('w-preview-bills').textContent = plan.bills > 0 ? `${plan.text} (${plan.bills} / 40 bills)` : '—';
    document.getElementById('w-preview-limit').textContent = formatPHP(dailyLeft);
    document.getElementById('w-preview-fee').textContent = '₱0.00 (On-Us)';

    let err = '';
    if (state.wAmount > 0) {
      if (state.wAmount % CONFIG.LIMITS.NOTE_MULTIPLE !== 0) err = 'Withdrawal amount must be in multiples of ₱100.';
      else if (state.wAmount > CONFIG.LIMITS.WITHDRAW_SINGLE_MAX) err = `Maximum ${formatPHP(CONFIG.LIMITS.WITHDRAW_SINGLE_MAX)} per single ATM withdrawal.`;
      else if (plan.bills > CONFIG.LIMITS.WITHDRAW_MAX_BILLS) err = `Exceeds ${CONFIG.LIMITS.WITHDRAW_MAX_BILLS}-bill dispenser limit (${plan.bills} bills). Switch to Standard Mix or lower amount.`;
      else if (state.wAmount > dailyLeft) err = `Exceeds remaining daily ATM withdrawal limit (${formatPHP(dailyLeft)}).`;
      else if (state.wAmount > acct.balance) err = 'Insufficient available balance for this withdrawal.';
    }

    document.getElementById('withdraw-error-banner').hidden = !err;
    document.getElementById('withdraw-error-text').textContent = err;
    document.getElementById('btn-w-continue').disabled = state.wAmount < 100 || Boolean(err);
  }

  function openWithdrawConfirm() {
    const acct = getActiveAcct();
    const plan = service.computeBillPlan(state.wAmount, state.wMix);
    document.getElementById('w-fee-disclosure-copy').textContent =
      'On-Us Quantum Bank ATM transaction — ₱0.00 acquirer fee applies.';

    document.getElementById('w-confirm-acct').textContent = `${acct.label} (${maskAcct(acct.accountNumber, true)})`;
    document.getElementById('w-confirm-amount').textContent = formatPHP(state.wAmount);
    document.getElementById('w-confirm-fee').textContent = formatPHP(0);
    document.getElementById('w-confirm-total').textContent = formatPHP(state.wAmount);
    document.getElementById('w-confirm-notes').textContent = `${plan.text} (${plan.bills} bills)`;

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
    document.getElementById('cam-total-bills').textContent = `${totalBills} / ${CONFIG.LIMITS.CAM_MAX_BILLS} bills`;
    document.getElementById('cam-total-amount').textContent = formatPHP(totalAmount);
    document.getElementById('cam-daily-left').textContent = formatPHP(dailyLeft);

    let err = '';
    if (totalBills > CONFIG.LIMITS.CAM_MAX_BILLS) err = `Maximum ${CONFIG.LIMITS.CAM_MAX_BILLS} bills accepted per deposit.`;
    else if (totalAmount > dailyLeft) err = `Exceeds remaining daily cash deposit limit (${formatPHP(dailyLeft)}).`;

    document.getElementById('cam-error-banner').hidden = !err;
    document.getElementById('cam-error-text').textContent = err;
    document.getElementById('btn-cam-count').disabled = totalBills === 0 || Boolean(err);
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
      const c = state.camCounts;
      const acct = getActiveAcct();
      const totalAmt = c[1000] * 1000 + c[500] * 500 + c[100] * 100;
      const totalB = c[1000] + c[500] + c[100];
      const rows = [1000, 500, 100]
        .filter((d) => c[d] > 0)
        .map((d) => `<div class="cam-break-row tabular-nums"><span>${c[d]} × ₱${d.toLocaleString('en-PH')}</span><strong>${formatPHP(c[d] * d)}</strong></div>`)
        .join('');
      document.getElementById('cam-verify-breakdown').innerHTML =
        rows + `<div class="cam-break-row tabular-nums" style="padding-top:8px;border-top:1px solid var(--border-hairline);"><span>Total Notes Verified</span><strong>${totalB} bill(s)</strong></div>`;
      document.getElementById('cam-verify-acct').textContent = `${acct.shortLabel} (${maskAcct(acct.accountNumber, true)})`;
      document.getElementById('cam-verify-total').textContent = formatPHP(totalAmt);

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
      grid.innerHTML = `<div class="empty-note" style="grid-column:1/-1;">No matching Philippine bank or e-wallet.</div>`;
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
        ? `${inst.minLen} digits`
        : `${inst.minLen}–${inst.maxLen} digits`;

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
    if (recAcct.length < inst.minLen || recAcct.length > inst.maxLen) err = `${inst.name} requires ${inst.minLen === inst.maxLen ? inst.minLen : `${inst.minLen}–${inst.maxLen}`} digits.`;
    else if (state.tRail === 'internal' && recAcct === acct.accountNumber.replace(/\D/g, '')) err = 'Source and recipient accounts cannot be the same.';
    else if (recName.length < 3) err = 'Enter the recipient name.';
    else if (!Number.isFinite(amount) || amount < 1) err = 'Enter a valid PHP transfer amount.';
    else if (amount > railInfo.txnLimit) err = `Exceeds ${railInfo.name} per-transaction limit (${formatPHP(railInfo.txnLimit)}).`;
    else if (round2(amount + railInfo.fee) > acct.balance) err = `Insufficient balance (need ${formatPHP(amount + railInfo.fee)}).`;

    if (err) {
      HardwareAudio.errorBeep();
      document.getElementById('transfer-error-text').textContent = err;
      errBox.hidden = false;
      return;
    }

    state.tDraft = { accountId, institutionId: inst.id, rail: state.tRail, recipientAccount: recAcct, recipientName: recName, amount, note };
    const railTag = state.tRail === 'internal' ? 'Instant' : state.tRail === 'instapay' ? 'Real-Time' : 'Batch';
    document.getElementById('t-confirm-rail').textContent = `${railInfo.name} · ${railTag}`;
    document.getElementById('t-confirm-from').textContent = `${acct.shortLabel} (${maskAcct(acct.accountNumber, true)})`;
    document.getElementById('t-confirm-bank').textContent = inst.name;
    document.getElementById('t-confirm-acct').textContent = recAcct;
    document.getElementById('t-confirm-name').textContent = recName;
    document.getElementById('t-confirm-amount').textContent = formatPHP(amount);
    document.getElementById('t-confirm-fee').textContent = formatPHP(railInfo.fee);
    document.getElementById('t-confirm-settle').textContent = railInfo.settlement;
    document.getElementById('t-confirm-total').textContent = formatPHP(amount + railInfo.fee);

    const pv = document.getElementById('t-payee-banner');
    const authBtn = document.getElementById('btn-transfer-authorize');
    pv.dataset.state = 'checking';
    document.getElementById('t-payee-title').textContent = state.tRail === 'internal'
      ? 'Quantum Bank Account Verification'
      : 'Payee Validation Readiness (PNPI / InstaPay Mar 1, 2027)';
    document.getElementById('t-payee-desc').textContent = `Checking ${inst.name} recipient account...`;
    document.getElementById('t-payee-alias').textContent = '—';
    authBtn.disabled = true;

    document.getElementById('transfer-step-entry').hidden = true;
    document.getElementById('transfer-step-confirm').hidden = false;

    const result = await service.validatePayee(state.tDraft);
    pv.dataset.state = 'ready';
    document.getElementById('t-payee-desc').textContent = result.desc;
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
      grid.innerHTML = `<div class="empty-note" style="grid-column:1/-1;">No matching biller.</div>`;
      return;
    }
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
      sub.textContent = b.category.charAt(0).toUpperCase() + b.category.slice(1);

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
    document.getElementById('b-selected-note').textContent = b.note;
    document.getElementById('bills-ref-label').textContent = b.refLabel;
    document.getElementById('bills-ref-input').placeholder = b.alphanumeric ? 'S2612000481920' : `${b.minLen} digits`;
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
    if (refNumber.length < b.minLen || refNumber.length > b.maxLen) err = `${b.name} requires ${b.minLen === b.maxLen ? b.minLen : `${b.minLen}–${b.maxLen}`} ${b.alphanumeric ? 'characters' : 'digits'}.`;
    else if (subscriber.length < 2) err = 'Enter the account or member name.';
    else if (!Number.isFinite(amount) || amount < 1) err = 'Enter a valid PHP bill amount.';
    else if (round2(amount + b.fee) > acct.balance) err = `Insufficient balance (need ${formatPHP(amount + b.fee)}).`;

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
    const masked = state.privacyMasked;
    document.getElementById('balance-cards-grid').innerHTML = state.accounts.map((a) => `
      <article class="bal-card${a.accountId === state.activeAccountId ? ' is-active' : ''}">
        <div class="bal-card__head">
          <div>
            <h2>${esc(a.label)}</h2>
            <p class="tabular-nums">${esc(maskAcct(a.accountNumber, masked))}</p>
          </div>
          <span class="pill pill--ok">${esc(a.status)}</span>
        </div>
        <div>
          <span class="field__label">Available Balance</span>
          <div class="bal-card__figure tabular-nums">${esc(maskPHP(a.balance, masked))}</div>
        </div>
        <div class="bal-card__metrics tabular-nums">
          <div><span>Ledger Balance</span><strong>${esc(maskPHP(a.balance + a.holdAmount, masked))}</strong></div>
          <div><span>ATM Limit Left</span><strong>${esc(formatPHP(Math.max(0, CONFIG.LIMITS.WITHDRAW_DAILY_MAX - a.dailyWithdrawn)))}</strong></div>
          <div><span>InstaPay Limit Left</span><strong>${esc(formatPHP(Math.max(0, CONFIG.RAILS.instapay.dailyLimit - a.dailyTransferred)))}</strong></div>
        </div>
      </article>
    `).join('');
  }

  async function renderHistoryScreen() {
    await refreshAccounts();
    const masked = state.privacyMasked;
    const sel = document.getElementById('history-acct-filter');
    sel.innerHTML = `<option value="all">All Accounts</option>` + state.accounts.map((a) => `
      <option value="${esc(a.accountId)}" ${state.hAcct === a.accountId ? 'selected' : ''}>${esc(a.shortLabel)} (${esc(maskAcct(a.accountNumber, masked))})</option>
    `).join('');

    const rows = await service.transactions.list({ accountId: state.hAcct, type: state.hType, search: state.hSearch, sort: state.hSort });
    document.getElementById('history-empty').hidden = rows.length > 0;
    const tbody = document.getElementById('history-tbody');
    tbody.innerHTML = rows.map((tx) => {
      const sign = tx.direction === 'credit' ? '+' : '−';
      const amt = masked ? `${sign} ₱ ••••` : `${sign} ${formatPHP(tx.totalAmount)}`;
      const pill = tx.type === 'deposit' ? 'pill--ok' : tx.type === 'transfer' ? 'pill--info' : 'pill--neutral';
      return `
        <tr>
          <td class="tabular-nums nowrap">${esc(formatDateParts(tx.timestamp).short)}</td>
          <td class="mono-code nowrap">${esc(tx.referenceId)}</td>
          <td><strong>${esc(tx.title)}</strong><span class="row-sub">${esc(tx.counterparty || tx.channel)}</span></td>
          <td><span class="pill ${pill}">${esc(tx.type.toUpperCase())}</span></td>
          <td class="text-right tabular-nums nowrap ${tx.direction === 'credit' ? 'amt-credit' : 'amt-debit'}">${esc(amt)}</td>
          <td class="text-right tabular-nums nowrap">${esc(maskPHP(tx.balanceAfter, masked))}</td>
          <td class="text-right"><button type="button" class="btn btn--ghost btn--sm" data-view-slip="${esc(tx.referenceId)}">View</button></td>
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

  function openChangePinScreen() {
    state.cpActive = 'current';
    state.cpValues = { current: '', next: '', confirm: '' };
    document.getElementById('cp-error-banner').hidden = true;
    renderChangePinSlots();
    showScreen('change-pin');
  }

  function renderChangePinSlots() {
    CP_FIELD_ORDER.forEach((field) => {
      const val = state.cpValues[field];
      const row = document.querySelector(`#cp-fields [data-cp-field="${field}"]`);
      const container = document.getElementById(`cp-slots-${field}`);
      if (!row || !container) return;
      row.classList.toggle('is-focused', state.cpActive === field);
      container.querySelectorAll('.cp-slot').forEach((slot, i) => {
        slot.classList.toggle('is-filled', i < val.length);
        slot.classList.toggle('is-active', state.cpActive === field && i === val.length);
      });
      container.setAttribute('aria-label', `${val.length} of 4 digits entered`);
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
    document.getElementById('hw-proc-title').textContent = t('changePin.updating');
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

    document.getElementById('hw-proc-title').textContent = 'Processing your transaction...';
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

  function startNonWithdrawalHardwareSequence(procTitle, commitFn) {
    clearHwTimers();
    state.hw.flowKind = 'non-withdraw';
    state.hw.wantsReceipt = false;
    state.hw.tx = null;

    document.getElementById('hw-proc-title').textContent = procTitle;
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
    let secs = CONFIG.RECEIPT_CHOICE_SECS;
    const note = document.getElementById('hw-receipt-timer-note');
    note.textContent = `Automatically selecting NO in ${secs}s`;

    hwInterval(() => {
      secs -= 1;
      note.textContent = `Automatically selecting NO in ${Math.max(0, secs)}s`;
      if (secs <= 0) handleReceiptChoice(false);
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

    wrap.dataset.urgent = 'false';
    head.textContent = 'PLEASE TAKE YOUR CARD';
    sub.textContent = beforeCash ? 'Collect your card before cash is dispensed.' : 'Please remove your card to finish your session.';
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
        wrap.dataset.urgent = 'true';
        sub.textContent = 'Please take your card immediately — warning tone active!';
        HardwareAudio.urgentBeep();
      }
      if (secs <= 0) {
        clearHwTimers();
        if (beforeCash && state.hw.tx) {
          await service.reverseWithdrawalForRetainedCard(state.hw.tx.referenceId);
        }
        runFarewellStep({
          danger: true,
          title: 'Card retained for your security',
          sub: 'Withdrawal aborted and reversed. Please call (02) 8888-7200 or visit any Quantum Bank branch.',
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

  function runCountingCashStep() {
    clearHwTimers();
    const tx = state.hw.tx;
    const bills = tx.billCount || 1;
    const duration = Math.min(5200, 2200 + bills * 220);

    document.getElementById('hw-count-breakdown').textContent = `${tx.billText} (${bills} ${bills === 1 ? 'bill' : 'bills'})`;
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

    wrap.dataset.urgent = 'false';
    document.getElementById('hw-cash-total').textContent = formatPHP(tx.amount);
    document.getElementById('hw-cash-headline').textContent = 'PLEASE TAKE YOUR CASH';
    sub.textContent = `${tx.billText} (${tx.billCount} bills)`;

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
        wrap.dataset.urgent = 'true';
        sub.textContent = 'Please take your cash immediately before retraction!';
        HardwareAudio.urgentBeep();
      }
      if (secs <= 0) {
        clearHwTimers();
        await service.markCashRetracted(tx.referenceId);
        runFarewellStep({
          danger: true,
          title: 'Uncollected cash retracted into terminal safe for your protection',
          sub: `Reference ${tx.referenceId} logged. Contact (02) 8888-7200 for account reconciliation.`,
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
      ['DATE', parts.date],
      ['TIME', parts.time],
      ['LOCATION', CONFIG.LOCATION],
      ['TERMINAL ID', CONFIG.TERMINAL_ID],
      ['RECEIPT NO.', tx.referenceId],
      ['CARD NO.', cardMask],
      ['TXN TYPE', tx.title],
      ['RAIL / CH.', tx.rail || 'ON-US'],
      ['AMOUNT', formatPHP(tx.amount)],
      ['FEE', formatPHP(tx.fee || 0)],
      ['AVAIL. BAL.', formatPHP(tx.balanceAfter)]
    ];
    if (tx.counterparty) rows.splice(8, 0, ['DETAILS', tx.counterparty]);

    document.getElementById('thermal-slip-dl').innerHTML = rows.map(([k, v]) => `
      <div class="thermal-slip__row">
        <dt>${esc(k)}</dt>
        <dd class="tabular-nums">${esc(v)}</dd>
      </div>
    `).join('');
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
      document.getElementById('slip-side-title').textContent = 'Receipt Printed';
      document.getElementById('slip-side-sub').textContent = 'Thermal slip generated on terminal.';
      document.getElementById('btn-hw-slip-done').textContent = 'Continue';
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
    document.getElementById('slip-side-title').textContent = 'Transaction Slip Summary';
    document.getElementById('slip-side-sub').textContent = 'Read-only thermal slip summary from ledger.';
    document.getElementById('btn-hw-slip-done').textContent = 'Back to History';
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

  function runFarewellStep({ danger = false, title, sub, holdMs = CONFIG.FAREWELL_MS } = {}) {
    clearHwTimers();
    clearIdleTimers();
    state.authenticated = false;
    const box = document.getElementById('hw-farewell-box');
    box.dataset.variant = danger ? 'danger' : 'ok';
    document.getElementById('hw-farewell-title').textContent = title || 'Thank you for banking with Quantum Bank.';
    const subEl = document.getElementById('hw-farewell-sub');
    subEl.textContent = sub || 'THE FUTURE OF FINANCE';
    subEl.classList.toggle('farewell-tagline', !danger && !sub);
    showScreen('hw-farewell');

    hwTimeout(() => {
      showScreen('attract');
    }, holdMs);
  }

  // Privacy toggle, language & clock
  function syncPrivacyButtons() {
    const label = state.privacyMasked ? 'Show' : 'Hide';
    document.querySelectorAll('.privacy-label').forEach((el) => { el.textContent = label; });
  }

  function togglePrivacy() {
    state.privacyMasked = !state.privacyMasked;
    HardwareAudio.eppBeep();
    syncPrivacyButtons();
    if (state.screen === 'balance') renderBalanceScreen();
    else if (state.screen === 'history') renderHistoryScreen();
  }

  function setLanguage(lang) {
    state.lang = lang;
    document.documentElement.lang = lang === 'fil' ? 'tl' : 'en';
    document.querySelectorAll('#topbar-lang-switch [data-lang]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    });
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
  }

  function startTopbarClock() {
    const dateEl = document.getElementById('topbar-date');
    const clockEl = document.getElementById('topbar-clock');
    const tick = () => {
      const now = new Date();
      dateEl.textContent = now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
      clockEl.textContent = now.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', hour12: true });
    };
    tick();
    window.setInterval(tick, 15000);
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
      showToast('Cash returned from deposit bin.');
      await renderMainMenu();
      showScreen('menu');
    });
    document.getElementById('btn-cam-confirm').addEventListener('click', () => {
      const snapshot = { ...state.camCounts };
      state.camCounts = { 1000: 0, 500: 0, 100: 0 };
      startNonWithdrawalHardwareSequence('Crediting cash deposit...', () => service.commitDeposit({ accountId: state.activeAccountId, counts: snapshot }));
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
      startNonWithdrawalHardwareSequence('Processing transfer...', () => service.commitTransfer(draft));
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
      startNonWithdrawalHardwareSequence('Processing bill payment...', () => service.commitBill(draft));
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
