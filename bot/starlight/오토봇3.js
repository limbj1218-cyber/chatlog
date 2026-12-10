/**
 * ═══════════════════════════════════════════════════════════
 *  오토봇3 — 오토3·오토3프프 방 자동응답 봇 (2026-12-02, bot/오토봇.js 를 복사해 방만 바꾼 것)
 *  오토봇(2기 방들)과는 방·데이터·로더가 따로다. 오토봇을 고쳐도 여기는 따라오지 않는다.
 *
 *  ◆ 명령어 (등록·삭제는 REG_KINDS 의 from 방에서만, 등록분은 그 갈래의 rooms 에서 반응)
 *    /리스트   → 이 방에서 반응하는 트리거 목록 (누구나)
 *               LIST_SPLIT 에 있는 방에서는 방별로 갈라서 보여준다
 *    /오토3    → 진단 (방 인식·데이터 상태·버전) — 모든 방에서 동작
 *    /삭제내역 → 오토3·오토3프프에서 지운 메시지 모아 보기 (오토워커 조교방에서만, 누구나 — StarLight 판 카톡 DB 감지로 모은 것)
 *               /삭제내역 50 (개수, 최대 50) · /삭제내역 영희 (지운 사람 이름 일부)
 *    /닉변감지 → 이 방에서 대화명을 바꾼 사람 (처음 이름 → … → 지금 이름, 누구나)
 *    /요약     → 매일 대화 요약 페이지 주소 (누구나)
 *    /요약올리기 → 오늘 대화를 지금 바로 올려 페이지를 갱신 (SUMMARY_ADMINS)
 *    /오토3토큰 <깃헙 토큰> → 요약을 올릴 때 쓰는 토큰을 폰에 저장 (SUMMARY_ADMINS, 그냥 /오토3토큰 은 상태)
 *               카페 새 글 알림도 이 토큰을 쓴다 (2026-12-06)
 *    /카페     → 카페 새 글 알림 상태 (오토워커 조교방에서만, 누구나) — 새 글은 CAFE.rooms(오토3·오토3프프·조교방)에 저절로 알린다
 *
 *    [오토워커 조교방]  /등록_명령어_할말 → 오토3·오토3프프에서 반응
 *                      /프반_명령어_할말 → 오토3프프에서만 반응
 *                      /삭제_명령어      → 지운다
 *                      /사진 이름        → 오토3·오토3프프에서 "이름" 을 치면 폰 Download 의 이름.jpg(png) 를 보낸다
 *                                          (이름1·이름2·이름3… 으로 넣어 두면 묶어서 한 번에) · /사진삭제 이름 · /사진(목록)
 *    등록·삭제는 오토워커 조교방에서만 된다 (오토3·오토3프프에서 쳐도 아무 말 안 한다)
 *
 *  ◆ 데이터 — 두 갈래다
 *    ① 고정: 깃헙에서 오토봇3데이터.json 을 받아 쓰고, 받은 내용을 폰에 캐시한다.
 *       네트워크가 죽어도 마지막으로 받은 내용으로 계속 동작한다.
 *       갱신: 앱 시작 시 / 30분마다 / 방에서 /오토3업데이트 (즉시)
 *    ② 등록: 방에서 /등록 으로 넣은 것. 폰 파일(등록응답.json)에만 있고 깃헙에는 올라가지 않는다.
 *       메시지 흐름에서 네트워크를 쓰면 봇이 멈추기 때문이다. 앱을 지우면 같이 사라진다.
 *       고정 트리거와 이름이 겹치면 등록을 거절한다 (고정을 덮어쓸 수 없다).
 *
 *  ◆ 매일 대화 요약 (2026-12-03): SUMMARY_ROOMS(오토3) 의 대화를 날짜별로 모아 두었다가
 *    날짜가 바뀐 뒤 그 방의 첫 메시지 때 전날 것을 깃헙 chats/방이름-날짜.txt 로 올린다
 *    → 벽타기 워크플로우(summarize.yml)가 클로드로 rooms/방이름/ 페이지를 갱신한다.
 *
 *  ◆ 카페 새글 알림은 이 봇에 없다 — 별도 스크립트 bot/카페봇.js 가 담당한다.
 *    (네트워크·타이머가 얽힌 쪽을 같이 두면 문제가 생겼을 때 자동응답까지 느려진다)
 *
 *  ◆ StarLight(NeonJS) 판 (2026-11-16) — bot/오토봇3.js(메신저봇R 판)를 그대로 두고 따로 만든 것
 *    - 이 파일은 ES 모듈이다. 내보낸 함수 하나(export default)에 본체 전체가 들어 있고,
 *      로더(bot/starlight/오토봇3로더.js)가 (방 목록, 폰 기능 __PLAT__) 을 넘겨 부른다.
 *    - 파일·네트워크는 전부 __PLAT__ 으로만 한다 (java·FileStream·Thread 없음).
 *    - 자동응답 로직은 메신저봇R 판과 같다. 메신저봇R 판을 고치면
 *      python bot/starlight/make_neon_auto.py 오토봇3 로 다시 만든다.
 *    - NeonJS 는 한 번에 한 작업만 돌리므로 메시지가 동시에 처리될 일이 없다.
 * ═══════════════════════════════════════════════════════════
 */
export default function autoBody(__ROOMS__, __PLAT__) {
var scriptName = "오토봇3";
var BOT_VER = "1211-1s11";

// ─────────────── 설정 (여기만 고치면 됨) ───────────────
var ROOMS = [
    "오토3프프",
    "오토3"
];

// 로더(MY_ROOMS)가 위 ROOMS 를 덮어쓰므로, 로더를 다시 붙여넣지 않고 방을 늘리려면 여기에 적는다.
var EXTRA_ROOMS = [
    "오토워커 조교방"
];

var PREFIX = "/";                  // 명령어 접두사
var COMMON_KEY = "_공통";          // 모든 방에 공통 적용되는 데이터 키
var REFRESH_MIN = 30;              // 데이터 자동 갱신 주기 (분)
var LIST_MAX = 30;                 // /리스트 에 한 번에 보여줄 최대 개수

// 트리거 이름이 "*" 로 시작하면 메시지 전체가 아니라 "그 낱말이 들어 있기만 해도" 응답한다.
// 보통 대화에 섞여 나오는 말이라 같은 방에서 연달아 터지지 않게 쿨다운을 둔다.
var CONTAIN_MARK = "*";
var CONTAIN_COOL_MIN = 20;         // 같은 포함 트리거는 방마다 이 분 안에 한 번만

var DATA_URL = "https://raw.githubusercontent.com/limbj1218-cyber/chatlog/main/bot/" +
    encodeURIComponent("오토봇3데이터.json");

// ── 대화 기록 (삭제된 메시지 찾아보기용) ──
// 카톡은 삭제를 봇에게 알려주지 않으므로, 오는 메시지를 모아뒀다가 나중에 되짚어 보는 방식이다.
var LOG_ROOMS = ["오토3", "오토3프프", "오토워커 조교방"];   // 기록할 방
var VIEW_ROOM = "오토워커 조교방";                            // 조회 명령을 쓸 수 있는 방
var LOG_MAX = 3000;                                         // 방마다 보관할 최대 개수
var LOG_SHOW = 15;                                          // 한 번에 보여줄 개수
var LOG_NEAR_MIN = 5;                                       // 시각으로 찾을 때 앞뒤 몇 분까지
var LOG_FLUSH_EVERY = 100;                                  // 몇 개마다 파일로 저장할지

// 조회 명령 → 어느 방의 기록을 보여줄지
// 2026-12-04 사용자: 조교방의 /삭제내역 은 "지운 메시지 모아 보기"(delListText)로 바꾸고, /삭제내역1·/삭제내역2 는 필요 없어서 뺐다.
// 대화 기록(logMessage)은 그대로 쌓으므로 다시 보려면 여기에 ["명령", "방"] 을 넣으면 된다.
var LOG_CMDS = [];

// ── 방에서 직접 등록하는 자동응답 ──
// 넣고 빼는 건 누구나 할 수 있다. 갈래마다 "어느 방에서 넣는지(from)" 와
// "어느 방에서 반응하는지(rooms)" 가 따로 정해져 있다.
var REG_SEP = "_";                                // /등록_명령어_할말
var REG_MAX = 200;                                // 갈래마다 등록 최대 개수

// 등록 갈래 — 넣는 방 / 명령어 / 폰에 저장할 파일 / 반응하는 방
// 갈래를 늘리려면 여기에 한 줄 더 적으면 된다.
// ※ cmd 는 갈래끼리 겹쳐도 된다 — 넣는 방(from)이 다르면 서로 다른 갈래로 친다.
// admin 을 적으면 대화명에 그 중 하나라도 든 사람만 넣고 뺄 수 있다. 없으면 누구나.
var REG_KINDS = [
    // 2026-12-02 사용자 요청: 등록·삭제는 오토워커 조교방에서만, 반응은 오토3·오토3프프
    { from: "오토워커 조교방", cmd: "등록", file: "등록응답.json", rooms: ["오토3", "오토3프프"] },
    { from: "오토워커 조교방", cmd: "프반", file: "프반응답.json", rooms: ["오토3프프"] }
];

// /리스트 를 방별로 갈라 보여줄 방. 여기 없는 방은 자기 것만 한 목록으로 보여준다.
var LIST_SPLIT = {
    "오토워커 조교방": ["오토3", "오토3프프"]
};

// 사람에게 보여줄 때만 쓰는 이름. ※ 방을 가려내는 기준은 끝까지 실제 방 이름이다 —
//   ROOMS·REG_KINDS·LOG_ROOMS 같은 목록에는 절대 이 이름을 쓰지 말 것.
var ROOM_LABELS = {
    "오토3": "오토3사담방",
    "오토3프프": "오토3프반"
};

function roomLabel(room) {
    return ROOM_LABELS.hasOwnProperty(room) ? ROOM_LABELS[room] : room;
}

/** 방 목록을 보여줄 때 (예: "오토3사담방·오토3프반") */
function roomLabels(rooms) {
    var out = [];
    for (var i = 0; i < rooms.length; i++) out.push(roomLabel(rooms[i]));
    return out.join("·");
}

// ── 매일 대화 요약 페이지 (2026-12-03, 사용자: 오토3 방 대화를 매일 요약해 깃헙 페이지로) ──
// 그날 대화를 폰에 모아 두었다가 매일 SUMMARY_NOTICE_TIMES(오전 9시·오후 3시) 조금 전에 그때까지의 대화를
// 깃헙 chats/방이름-날짜.txt 로 올린다 → .github/workflows/summarize.yml 이 rooms/방이름/ 페이지를 갱신 →
// 그 시각에 방에 "대화 요약이 업데이트됐어요 + 주소" 를 알린다 (2026-12-03 사용자: 아침 9시·오후 3시, 그 시간까지 정리된 걸로).
// 메시지가 와서 올리는 일은 없다 — /요약 은 주소만 보여 준다 (사용자). 관리자의 /요약올리기 만 바로 올린다.
var SUMMARY_ROOMS = ["오토3"];                  // 요약할 방
// 대화명에 이 말이 들어 있는 사람의 말은 요약에 넣지 않는다 (2026-12-05 사용자: 오픈채팅봇이 한 말은 반영하지 마). 띄어쓰기는 보지 않는다
var SUMMARY_SKIP_SENDERS = ["오픈채팅봇"];
var SUMMARY_ADMINS = ["후파", "임병진"];         // /요약올리기·/오토3토큰 (대화명에 들어 있으면)
var SUMMARY_REPO = "limbj1218-cyber/chatlog";
var SUMMARY_BRANCH = "main";
var SUMMARY_PAGE_BASE = "https://limbj1218-cyber.github.io/chatlog/rooms/";
var SUMMARY_FILE = "일일기록.json";             // 오늘 대화 + 아직 못 올린 날 (폰 파일)
var SUMMARY_TOKEN_FILE = "요약토큰.txt";         // 깃헙 토큰 — chatlog 저장소 Contents 읽기/쓰기
var SUMMARY_FLUSH_EVERY = 10;                  // 몇 줄마다 폰에 저장할지
var SUMMARY_DAY_MAX = 20000;                   // 하루 최대 줄 수
var SUMMARY_KEEP_DAYS = 7;                     // 못 올린 날을 며칠까지 들고 있을지
var SUMMARY_RETRY_MIN = 10;                    // /요약올리기 때 밀린 날을 다시 올리는 간격
var SUMMARY_NOTICE_TIMES = ["09:00", "15:00"];  // 이 시각(한국)에 그때까지 정리된 페이지를 방에 알린다
var SUMMARY_PREP_MIN = 20;                     // 알리기 몇 분 전에 대화를 올리는지 (정리에 8~13분 걸린다)
var SUMMARY_WAIT_MIN = 40;                     // 알릴 시각부터 정리가 끝나길 몇 분까지 기다리는지 (넘으면 그냥 알린다)
var SUMMARY_CHECK_MIN = 2;                     // 정리가 끝났는지(올린 파일이 지워졌는지) 몇 분마다 보는지
var SUMMARY_TICK_SEC = 30;                     // 시계가 몇 초마다 도는지

// ── 닉네임 양식 안내 (2026-12-03, 사용자: 양식에 안 맞는 사람이 말하면 바꾸기 전까지 매번) ──
// 양식 = 본명 가운데 글자를 @ 로 + ( ) 안에 디하클 닉네임. 예: 임@진(후파)
// 대화명이 양식에 맞지 않는 사람이 NICK_RULE_ROOMS 에서 말할 때마다 안내한다 (말은 평소처럼 처리한다).
var NICK_RULE_ROOMS = ["오토3", "오토3프프"];   // 안내할 방
// 대화명에 이 말이 들어 있으면 안내하지 않는다 (조교·강사·스태프 — 2026-12-03 사용자: 유랑·개발남 노씨·스태프·오픈채팅봇)
// 띄어쓰기는 보지 않는다 ("개발남 노씨"·"개발남노씨" 둘 다 빠진다)
var NICK_RULE_SKIP = ["[조교]", "유랑", "개발남 노씨", "스태프", "오픈채팅봇", "마케터제이", "버터봇", "환타"];   // 마케터제이 = 주원(마케터제이), 2026-12-05 사용자 · 환타 2026-12-09 · 버터봇 2026-12-07 사용자
var NICK_RULE_EXAMPLE = "임@진(후파)";
// 이름@이름(닉네임) — @·괄호는 전각(＠（）)도, 괄호 앞 띄어쓰기도 받는다
var NICK_RULE_RE = /^[^\s@＠()（）]+[@＠][^\s@＠()（）]*\s*[(（]\s*[^()（）]*[^\s()（）][^()（）]*[)）]$/;
// ────────────────────────────────────────────────────────

var REFRESH_MS = REFRESH_MIN * 60 * 1000;
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/** 이 방에서 동작해야 하는지 (로더 목록 + 추가 목록) */
function inRooms(room) {
    return ROOMS.indexOf(room) !== -1 || EXTRA_ROOMS.indexOf(room) !== -1;
}

// ═══════════════ 앱 호환 계층 (StarLight NeonJS) ═══════════════
// 파일·네트워크·백그라운드는 전부 로더가 준 __PLAT__ 으로만 한다 (java·FileStream·Thread 없음).
// 파일은 이름만 쓴다 — 로더가 프로젝트 data 폴더에 넣는다.
var PLAT = __PLAT__ || {};

function fileRead(name) {
    try {
        var r = PLAT.read ? PLAT.read(name) : null;
        if (r === null || r === undefined || String(r) === "") return null;
        return String(r);
    } catch (e) { return null; }
}

function fileWrite(name, text) {
    try { return PLAT.write ? !!PLAT.write(name, String(text)) : false; } catch (e) { return false; }
}

// ※ 메신저봇R 판과 같은 파일 이름 — 옛 폰의 파일을 data 폴더에 그대로 넣으면 기록이 이어진다
var BASE_DIR = "";
var CACHE_FILE = "오토봇3캐시.json";
var LOG_FILE = "대화기록.json";
var PEOPLE_FILE = "사람.json";
for (var ki = 0; ki < REG_KINDS.length; ki++) {
    REG_KINDS[ki].path = REG_KINDS[ki].file;
}

/** 깃헙에서 텍스트 가져오기 → Promise<문자열> */
function fetchText(url) {
    var f = PLAT.fetch || fetch;
    return f(url, { headers: { "User-Agent": UA } }).then(function (res) {
        if (!res.ok) throw "HTTP " + res.status;
        return res.text().then(function (t) { return String(t); });
    });
}

/** 백그라운드 실행 — NeonJS 는 await 하는 동안 다른 메시지를 처리하므로 스레드가 필요 없다 */
function runAsync(fn) {
    try {
        Promise.resolve().then(fn).catch(function (e) { lastLoadErr = String(e); });
        return true;
    } catch (e) { return false; }
}

/**
 * 깃헙 저장소에 파일 하나를 올린다 (있으면 덮어쓴다). 끝나면 done(ok, code, note).
 * 메신저봇R 판은 스레드에서 java.net 으로 하고, 여기서는 fetch 를 기다리지 않고 돌려 둔다.
 */
function ghPutFile(path, text, message, token, done) {
    (async function () {
        var out = { ok: false, code: 0, note: "" };
        try {
            var f = PLAT.fetch || fetch;
            var url = ghContentsUrl(path);
            var hd = { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "User-Agent": "autobot3" };
            var sha = null;
            var g = await f(url + "?ref=" + SUMMARY_BRANCH, { headers: hd });
            if (g.status === 200) { try { sha = JSON.parse(String(await g.text())).sha; } catch (e) {} }
            var b = { message: message, branch: SUMMARY_BRANCH, content: b64utf8(text) };
            if (sha) b.sha = sha;
            var r = await f(url, { method: "PUT", body: JSON.stringify(b), headers: {
                "Authorization": hd.Authorization, "Accept": hd.Accept, "User-Agent": hd["User-Agent"],
                "Content-Type": "application/json; charset=utf-8" } });
            out.code = r.status;
            out.ok = r.status === 200 || r.status === 201;
            if (!out.ok) out.note = String(await r.text()).substring(0, 150);
        } catch (e) { out.note = String(e); }
        try { done(out.ok, out.code, out.note); } catch (e) {}
    })();
    return true;
}

/** 폰에 그 파일이 있는지 — true/false, 알 수 없으면 null (로더 코어 core-1203-2 부터 PLAT.exists) */
function mediaExists(path) {
    try { if (typeof PLAT.exists === "function") { var r = PLAT.exists(String(path)); return r === null || r === undefined ? null : !!r; } } catch (e) {}
    return null;
}

/** 깃헙 저장소에 그 파일이 아직 있는지 → done(true/false, 모르면 null) */
function ghExists(path, token, done) {
    (async function () {
        var r = null;
        try {
            var f = PLAT.fetch || fetch;
            var g = await f(ghContentsUrl(path) + "?ref=" + SUMMARY_BRANCH + "&t=" + new Date().getTime(), { headers: {
                "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "User-Agent": "autobot3" } });
            r = g.status === 200 ? true : (g.status === 404 ? false : null);
        } catch (e) { r = null; }
        try { done(r); } catch (e) {}
    })();
}

/** 깃헙 API 요청 하나 → done(code, body) (fetch 를 기다리지 않고 돌려 둔다) */
function ghReq(method, url, token, bodyStr, accept, done) {
    (async function () {
        var code = 0, body = "";
        try {
            var f = PLAT.fetch || fetch;
            var hd = { "Authorization": "Bearer " + token, "Accept": accept || "application/vnd.github+json", "User-Agent": "autobot3" };
            var o = { method: method, headers: hd };
            if (bodyStr) { o.body = bodyStr; hd["Content-Type"] = "application/json; charset=utf-8"; }
            var r = await f(url, o);
            code = r.status;
            body = String(await r.text());
        } catch (e) { body = String(e); }
        try { done(code, body); } catch (e) {}
    })();
}

/** 그 방에 먼저 말 걸기 — 로더 코어의 PLAT.send (봇 send → Chat.findRoom → 그 방 마지막 메시지의 방) */
function platSend(room, text) {
    try { return !!(PLAT.send && PLAT.send(String(room), String(text))); } catch (e) { return false; }
}

/** 백그라운드 시계 — 다시 컴파일하면 옛 setInterval 은 저절로 꺼진다 */
function startClock(fn, ms) {
    var si = PLAT.setInterval || (typeof setInterval === "function" ? setInterval : null);
    if (!si) return "";
    si(function () { try { fn(); } catch (e) {} }, ms);
    return "setInterval";
}

// ═══════════════ 자동응답 데이터 ═══════════════

var DATA = null;          // { "_공통": {트리거:내용}, "방이름": {...} }
var DATA_FROM = "없음";   // 서버 / 캐시 / 없음  (방에 보이는 말엔 "깃헙" 을 쓰지 않는다 — 2026-12-05 사용자)
var lastLoadAt = 0;       // 마지막 로드 "시도" 시각
var lastOkAt = null;      // 마지막 성공 시각
var lastLoadErr = null;

function parseData(txt) {
    var obj = JSON.parse(String(txt));
    if (!obj || typeof obj !== "object") throw "데이터 형식이 올바르지 않아요";
    return obj;
}

/** 깃헙에서 받아온다. 실패하면 폰 캐시로 대체 */
async function loadData() {
    lastLoadAt = new Date().getTime();
    try {
        // 중간 캐시된 옛 내용이 오지 않도록 시각을 붙인다
        var txt = await fetchText(DATA_URL + "?t=" + lastLoadAt);
        var obj = parseData(txt);
        DATA = obj;
        DATA_FROM = "서버";
        lastOkAt = new Date();
        lastLoadErr = null;
        if (CACHE_FILE) fileWrite(CACHE_FILE, txt);
        return true;
    } catch (e) {
        lastLoadErr = String(e);
    }
    if (DATA === null) {
        try {
            var c = CACHE_FILE ? fileRead(CACHE_FILE) : null;
            if (c) { DATA = parseData(c); DATA_FROM = "캐시"; return true; }
        } catch (e2) {}
    }
    return false;
}

/** 폰 캐시만 즉시 읽어 쓴다 (네트워크를 기다리지 않는다) */
function loadCacheOnly() {
    if (DATA !== null || !CACHE_FILE) return;
    try {
        var c = fileRead(CACHE_FILE);
        if (c) { DATA = parseData(c); DATA_FROM = "캐시"; }
    } catch (e) {}
}

/** 오래됐으면 백그라운드로 다시 받아온다 (메시지 처리는 기다리지 않는다) */
function refreshIfStale() {
    var now = new Date().getTime();
    if (now - lastLoadAt < REFRESH_MS) return;
    lastLoadAt = now;               // 실패해도 다음 주기까지는 재시도하지 않는다
    runAsync(function () { return loadData(); });
}

// ═══════════════ 방에서 등록한 자동응답 ═══════════════
// 깃헙 데이터와 달리 폰 파일에만 있다. 파일이 작아서 저장이 금방 끝나므로
// (대화기록과 달리) 그 자리에서 저장하고 성공/실패를 바로 알려준다.

var lastRegErr = null;

/** 갈래 하나의 { 트리거: 할말 } — 처음 찾을 때 파일에서 읽어 들인다 */
function regsOf(kind) {
    if (kind.cache) return kind.cache;
    kind.cache = {};
    if (!kind.path) return kind.cache;
    try {
        var t = fileRead(kind.path);
        if (t) {
            var o = JSON.parse(String(t));
            if (o && typeof o === "object") kind.cache = o;
        }
    } catch (e) { lastRegErr = String(e); }
    return kind.cache;
}

function saveRegs(kind) {
    if (!kind.path) { lastRegErr = "폰에 저장할 곳을 못 찾았어요"; return false; }
    try {
        if (fileWrite(kind.path, JSON.stringify(regsOf(kind)))) { lastRegErr = null; return true; }
        lastRegErr = "파일 쓰기 실패";
    } catch (e) { lastRegErr = String(e); }
    return false;
}

/** 이 방에서 넣고 뺄 수 있는 갈래들 */
function kindsFrom(room) {
    var out = [];
    for (var i = 0; i < REG_KINDS.length; i++) {
        if (REG_KINDS[i].from === room) out.push(REG_KINDS[i]);
    }
    return out;
}

/** 등록하는 방인지 */
function isRegRoom(room) {
    return kindsFrom(room).length > 0;
}

/** 이 갈래를 넣고 뺄 수 있는 사람인지 — admin 이 없으면 누구나 */
function canManage(kind, sender) {
    if (!kind.admin || kind.admin.length === 0) return true;
    var name = String(sender);
    for (var i = 0; i < kind.admin.length; i++) {
        if (name.indexOf(kind.admin[i]) !== -1) return true;
    }
    return false;
}


/** 두 갈래가 반응하는 방이 하나라도 겹치는지 — 겹칠 때만 이름이 부딪힌다 */
function overlaps(a, b) {
    for (var i = 0; i < a.rooms.length; i++) {
        if (b.rooms.indexOf(a.rooms[i]) !== -1) return true;
    }
    return false;
}

/**
 * 이 트리거가 이미 등록돼 있는 갈래. 없으면 null.
 * kind 를 주면 그 갈래와 **반응하는 방이 겹치는** 갈래만 본다 —
 * 겹치지 않으면 같은 이름을 써도 어느 쪽이 나갈지 헷갈릴 일이 없다.
 */
function kindHaving(trigger, kind) {
    for (var i = 0; i < REG_KINDS.length; i++) {
        if (kind && !overlaps(kind, REG_KINDS[i])) continue;
        if (regsOf(REG_KINDS[i]).hasOwnProperty(trigger)) return REG_KINDS[i];
    }
    return null;
}

function countOf(kind) {
    var n = 0, k, regs = regsOf(kind);
    for (k in regs) if (regs.hasOwnProperty(k)) n++;
    return n;
}

/** 모든 갈래를 합친 등록 개수 */
function regCount() {
    var n = 0;
    for (var i = 0; i < REG_KINDS.length; i++) n += countOf(REG_KINDS[i]);
    return n;
}

/**
 * 이 갈래의 등록분이 이 방에서 반응하는지 — 반응하는 방(rooms) + 넣는 방(from) 자신.
 * 2026-12-09 사용자: 조교방에서도 조교방에서 등록한 명령어가 오토3·오토3프프 구분 없이 다 나오게 (등록·프반 둘 다, /사진 도)
 */
function regReacts(kind, room) {
    return kind.rooms.indexOf(room) !== -1 || kind.from === room;
}

/** 이 방에서 실제로 동작하는 등록 개수 */
function regCountFor(room) {
    var n = 0;
    for (var i = 0; i < REG_KINDS.length; i++) {
        if (regReacts(REG_KINDS[i], room)) n += countOf(REG_KINDS[i]);
    }
    return n;
}

/** 이 방에서 등록분이 하나라도 동작하는지 */
function regActive(room) {
    for (var i = 0; i < REG_KINDS.length; i++) {
        if (regReacts(REG_KINDS[i], room)) return true;
    }
    return false;
}

/**
 * 이 방에 적용되는 트리거표 — 공통 위에 방별을 덮어쓴다.
 * withRegs 가 false 가 아니면 등록분도 얹는다 (고정 트리거는 덮어쓰지 않는다).
 */
function tableFor(room, withRegs) {
    var out = {}, k;
    if (DATA) {
        var common = DATA[COMMON_KEY];
        if (common) for (k in common) if (common.hasOwnProperty(k)) out[k] = common[k];
        var own = DATA[room];
        if (own) for (k in own) if (own.hasOwnProperty(k)) out[k] = own[k];
    }
    if (withRegs !== false) {
        for (var i = 0; i < REG_KINDS.length; i++) {
            if (!regReacts(REG_KINDS[i], room)) continue;
            var regs = regsOf(REG_KINDS[i]);
            // 고정(깃헙) 트리거는 덮어쓰지 않는다
            for (k in regs) if (regs.hasOwnProperty(k) && !out.hasOwnProperty(k)) out[k] = regs[k];
        }
    }
    return out;
}

/**
 * 깃헙에서 관리하는 고정 트리거인지 (등록분은 빼고 본다).
 * kind 를 주면 그 갈래가 반응하는 방만 본다 — 다른 방의 고정 트리거까지 막을 이유는 없다.
 */
// 고정 사진 응답 (2026-11-17 사용자 요청): 메시지 전체가 이 말이면 폰의 사진 파일을 보낸다.
// 사진은 폰의 FIXED_MEDIA_DIR(Download 폴더)에 그 이름으로 넣어 둔다. StarLight 판에서만 보낼 수 있다
// (메신저봇R 엔 사진 보내기가 없어 아무 말도 안 한다). 같은 이름은 /등록_ 으로 못 넣는다.
// 반응하는 방은 FIXED_MEDIA_ROOMS 에 적은 말이면 그 방들만, 안 적은 말이면 오토봇3의 모든 방.
// 파일 이름 끝이 ".*" 이면 확장자를 가리지 않는다 — MEDIA_EXTS 순서로 폰에 있는 것을 보낸다 (시간표.jpg 든 시간표.png 든).
// 2026-12-03 사용자: 사담방·프리미엄반 사진은 조교방에서 /사진 이름 으로 넣는다 (아래 PHOTO_REG — 시간표도 그쪽).
// 오픈프로필 안내 사진은 감지 쪽이라 따로 있다. 꼭 코드에 둬야 할 사진만 여기에 "말": "파일이름" 으로.
var FIXED_MEDIA_DIR = "/sdcard/Download";
// 2026-12-03 사용자: 조교방에서만 "메뉴얼"·"매뉴얼"(앞에 / 를 붙여도) → 폰의 메뉴얼.jpg(png)·매뉴얼.jpg(png) (아래 FIXED_MEDIA_ROOMS)
var FIXED_MEDIA = {
    "메뉴얼": "메뉴얼.*",
    "/메뉴얼": "메뉴얼.*",
    "매뉴얼": "매뉴얼.*",
    "/매뉴얼": "매뉴얼.*"
};
var MEDIA_EXTS = ["jpg", "png", "jpeg", "JPG", "PNG", "JPEG"];

// ── 방에서 등록하는 사진 응답 (2026-12-03 사용자: 사진을 늘릴 때마다 코드를 고치기 불편하다) ──
// 조교방에서 "/사진 이름" → 오토3·오토3프프에서 "이름" 을 치면 폰 FIXED_MEDIA_DIR 의 이름.jpg(png…) 를 보낸다.
// 이름1·이름2·이름3… 으로 넣어 두면 그것들을 묶어서 한 번에 보낸다 (번호가 끊기는 데까지 — 그땐 이름.jpg 는 안 씀).
// 사진 파일은 사용자가 미리 폰에 넣어 둔다 — 등록할 때 있는지 보고, 보낼 때마다 다시 찾는다(나중에 바꿔 넣어도 된다).
// 누구나(조교방에서), 저장은 폰 파일 PHOTO_REG.file 뿐. 이름이 텍스트 등록·고정 트리거와 겹치면 거절한다.
var PHOTO_REG = { from: "오토워커 조교방", rooms: ["오토3", "오토3프프"], file: "사진응답.json" };
var PHOTO_MAX = 100;            // 등록 최대 개수
var PHOTO_SERIES_MAX = 30;      // 이름1~이름30 까지 묶는다

var FIXED_MEDIA_ROOMS = {
    "메뉴얼": [VIEW_ROOM],
    "/메뉴얼": [VIEW_ROOM],
    "매뉴얼": [VIEW_ROOM],
    "/매뉴얼": [VIEW_ROOM]
};
var mediaLast = "";      // 마지막 사진 보내기 결과

/** "시간표.*" → ["시간표.jpg", "시간표.png", …] (".*" 가 아니면 그 파일 하나) */
function mediaCandidates(file) {
    file = String(file);
    if (file.slice(-2) !== ".*") return [file];
    var base = file.slice(0, -2), out = [];
    for (var i = 0; i < MEDIA_EXTS.length; i++) out.push(base + "." + MEDIA_EXTS[i]);
    return out;
}

/** 고정 사진 응답 — 보냈으면(보내려 했으면) true */
function handleFixedMedia(text, replier, room) {
    if (!FIXED_MEDIA.hasOwnProperty(text)) return false;
    if (FIXED_MEDIA_ROOMS.hasOwnProperty(text) && FIXED_MEDIA_ROOMS[text].indexOf(room) === -1) return false;
    var want = String(FIXED_MEDIA[text]);
    if (want.slice(-2) === ".*") sendNamedMedia(replier, room, want.slice(0, -2));
    else sendMediaFiles(replier, room, want, [want], false);
    return true;
}

/** 이름(확장자 없이)의 사진 파일 이름 하나 — 없으면 "", 있는지 알 수 없으면 null */
function mediaFirstFile(base) {
    for (var i = 0; i < MEDIA_EXTS.length; i++) {
        var f = base + "." + MEDIA_EXTS[i];
        var ex = mediaExists(FIXED_MEDIA_DIR + "/" + f);
        if (ex === null) return null;
        if (ex) return f;
    }
    return "";
}

/**
 * 이름으로 보낼 파일들 → { files, unknown }
 * 이름1 이 있으면 이름1·이름2·… 끊기는 데까지 (묶음), 없으면 이름 하나. 있는지 알 수 없으면 unknown
 */
function mediaFind(name) {
    var first = mediaFirstFile(name + "1");
    if (first === null) return { files: [], unknown: true };
    if (first) {
        var files = [first];
        for (var i = 2; i <= PHOTO_SERIES_MAX; i++) {
            var f = mediaFirstFile(name + i);
            if (!f) break;
            files.push(f);
        }
        return { files: files, unknown: false };
    }
    var one = mediaFirstFile(name);
    return { files: one ? [one] : [], unknown: one === null };
}

/** 이름으로 찾아 보낸다 (묶음이면 한 번에). 있는지 알 수 없으면(옛 로더 코어) jpg·png… 차례로 보내 본다 */
function sendNamedMedia(replier, room, name) {
    var show = name + " 사진";
    if (!replier || typeof replier.sendMedia !== "function") { mediaLast = "이 앱에선 사진을 못 보내요"; return; }
    var found = mediaFind(name);
    if (found.unknown) { sendMediaFiles(replier, room, show, mediaCandidates(name + ".*"), true); return; }
    if (!found.files.length) {
        mediaLast = show + " 없음";
        try { replier.reply("⚠️ " + show + "(" + name + ".jpg·png 또는 " + name + "1·" + name + "2…)이 폰 Download 폴더에 없어요."); } catch (e) {}
        return;
    }
    sendMediaFiles(replier, room, show, found.files, false);
}

var mediaBusy = {};     // 방 → 묶음 사진을 보내기 시작한 때 (카톡 공유 화면을 거치므로 끝날 때까지 그 방은 또 안 보낸다)

/**
 * 파일들을 보낸다. 여러 장이면 한 번에 묶어서(StarLight sendMedia 가 목록을 받는다).
 * oneByOne 이면 files 는 후보들이고, 하나씩 보내 보다 되는 것에서 멈춘다 (있는지 모를 때)
 */
function sendMediaFiles(replier, room, show, files, oneByOne) {
    if (!replier || typeof replier.sendMedia !== "function") { mediaLast = "이 앱에선 사진을 못 보내요"; return; }
    function fail(e) {
        mediaLast = show + " 실패 — " + e;
        try { replier.reply("⚠️ " + show + "을 못 보냈어요. 폰 Download 폴더에 있는지 봐 주세요."); } catch (e2) {}
    }
    if (!oneByOne && files.length > 1) {
        var now = new Date().getTime();
        if (mediaBusy[room] && now - mediaBusy[room] < 60000) return;
        mediaBusy[room] = now;
        var paths = [];
        for (var i = 0; i < files.length; i++) paths.push(FIXED_MEDIA_DIR + "/" + files[i]);
        var done = function () { mediaBusy[room] = 0; };
        try {
            var pm = replier.sendMedia(paths);
            mediaLast = show + " " + files.length + "장 보내는 중";
            if (pm && typeof pm.then === "function") {
                pm.then(function (r) {
                    done();
                    var err = r && r.error ? String(r.error) : "";
                    var bad = r && r.failed ? (typeof r.failed === "number" ? r.failed : (Number(r.failed.length) || 0)) : 0;
                    if (err && bad === 0) bad = files.length;
                    if (bad >= files.length) fail(err || "전부 실패");
                    else if (bad > 0) {
                        mediaLast = show + " " + files.length + "장 중 " + bad + "장 실패";
                        try { replier.reply("⚠️ " + show + " " + files.length + "장 중 " + bad + "장을 못 보냈어요."); } catch (e3) {}
                    } else mediaLast = show + " " + files.length + "장 보냄 ✅";
                }, function (e) { done(); fail(e); });
            } else done();
        } catch (e) { done(); fail(e); }
        return;
    }
    function tryAt(k) {
        var file = files[k];
        function next(e) { if (oneByOne && k + 1 < files.length) tryAt(k + 1); else fail(e); }
        try {
            var p = replier.sendMedia(FIXED_MEDIA_DIR + "/" + file);
            mediaLast = file + " 보내는 중";
            if (p && typeof p.then === "function") {
                p.then(function (r) {
                    var err = r && r.error ? String(r.error) : "";
                    if (err) next(err); else mediaLast = file + " 보냄 ✅";
                }, next);
            }
        } catch (e) { next(e); }
    }
    tryAt(0);
}

// ── 방에서 등록하는 사진 응답 ──
var photoCache = null;

function photoPath() { return sumPath(PHOTO_REG.file); }

/** { 이름: { at, by } } — 처음 찾을 때 파일에서 읽는다 */
function photoRegs() {
    if (photoCache) return photoCache;
    photoCache = {};
    var p = photoPath();
    if (!p) return photoCache;
    try {
        var t = fileRead(p);
        if (t) { var o = JSON.parse(String(t)); if (o && typeof o === "object") photoCache = o; }
    } catch (e) { lastRegErr = String(e); }
    return photoCache;
}

function savePhotos() {
    var p = photoPath();
    if (!p) { lastRegErr = "폰에 저장할 곳을 못 찾았어요"; return false; }
    try {
        if (fileWrite(p, JSON.stringify(photoRegs()))) { lastRegErr = null; return true; }
        lastRegErr = "파일 쓰기 실패";
    } catch (e) { lastRegErr = String(e); }
    return false;
}

function photoNames() {
    var out = [], k, regs = photoRegs();
    for (k in regs) if (regs.hasOwnProperty(k)) out.push(k);
    out.sort();
    return out;
}

/** 지금 폰에서 찾은 파일들 */
function photoFilesText(name) {
    var f = mediaFind(name);
    if (f.unknown) return "(폰에 있는지 확인을 못 했어요 — 보낼 때 " + name + ".jpg·png 를 찾아요)";
    if (!f.files.length) return "⚠️ 지금 폰에 사진이 없어요";
    var shown = f.files.length > 10 ? f.files.slice(0, 10).join(", ") + " … 외 " + (f.files.length - 10) + "장" : f.files.join(", ");
    return shown + (f.files.length > 1 ? " (" + f.files.length + "장 묶어서)" : "");
}

/** /사진 이름 */
function photoAdd(rest, sender) {
    var name = String(rest).replace(/^\s+|\s+$/g, "");
    var usage = "이렇게 써 주세요\n" + PREFIX + "사진 이름\n" +
        "(폰 Download 에 이름.jpg·png, 또는 이름1·이름2·이름3… 으로 미리 넣어 두세요)";
    if (!name) return usage;
    if (name.charAt(0) === PREFIX || name.charAt(0) === CONTAIN_MARK) return "이름은 " + PREFIX + "·" + CONTAIN_MARK + " 로 시작할 수 없어요.";
    if (/[\\\/:*?"<>|\n]/.test(name) || name.length > 40) return "파일 이름에 쓸 수 없는 글자가 있거나 너무 길어요.";
    var regs = photoRegs();
    if (regs.hasOwnProperty(name)) return "「" + name + "」 는 이미 사진으로 등록돼 있어요.\n" + photoFilesText(name);
    if (isFixed(name, PHOTO_REG)) return "「" + name + "」 는 이미 있는 고정 명령어예요. 다른 이름을 써 주세요.";
    // 글(/등록_·/프반_)로 넣은 이름이어도 받는다 — 그 말을 치면 글 먼저, 사진을 이어서 보낸다 (2026-12-11 사용자: 이지워커 설명+사진)
    var owner = kindHaving(name, PHOTO_REG);
    if (photoNames().length >= PHOTO_MAX) return "사진은 " + PHOTO_MAX + "개까지예요. 안 쓰는 걸 먼저 지워 주세요.";
    var f = mediaFind(name);
    if (!f.unknown && !f.files.length) {
        return "⚠️ 폰 Download 폴더에 「" + name + "」 사진이 없어요.\n" +
            name + ".jpg(png) 또는 " + name + "1.jpg·" + name + "2.jpg… 로 먼저 넣어 주세요.";
    }
    regs[name] = { at: new Date().getTime(), by: String(sender) };
    if (!savePhotos()) { delete regs[name]; return "폰에 저장을 못 했어요 — 등록하지 않았습니다.\n" + (lastRegErr || ""); }
    return "📷 사진 등록했어요 (" + roomLabels(PHOTO_REG.rooms) + " / " + photoNames().length + "개)\n" +
        "─────────────\n" + name + "\n  ↓\n" + photoFilesText(name) +
        (owner ? "\n\n✍️ " + PREFIX + owner.cmd + " 으로 넣은 글과 사진을 같이 보내요 (글 먼저)" : "");
}

/** /사진삭제 이름 */
function photoDel(rest) {
    var name = String(rest).replace(/^\s+|\s+$/g, "");
    if (!name) return "이렇게 써 주세요\n" + PREFIX + "사진삭제 이름";
    var regs = photoRegs();
    if (!regs.hasOwnProperty(name)) return "「" + name + "」 는 사진으로 등록된 게 없어요.";
    var backup = regs[name];
    delete regs[name];
    if (!savePhotos()) { regs[name] = backup; return "폰에 저장을 못 했어요 — 지우지 않았습니다.\n" + (lastRegErr || ""); }
    return "🗑️ 사진 응답을 지웠어요 (" + photoNames().length + "개 남음)\n" + name + "\n(폰의 사진 파일은 그대로예요)";
}

/** /사진 (목록) */
function photoListText() {
    var names = photoNames();
    if (!names.length) return "📷 등록된 사진이 없어요.\n" + PREFIX + "사진 이름 으로 넣어요 (" + roomLabels(PHOTO_REG.rooms) + "에서 반응)";
    var lines = [];
    for (var i = 0; i < names.length; i++) lines.push(names[i] + " → " + photoFilesText(names[i]));
    return "📷 사진 응답 (" + names.length + "개 · " + roomLabels(PHOTO_REG.rooms) + ")\n─────────────\n" + lines.join("\n");
}

/** 조교방의 /사진 명령 — 처리했으면 true */
function photoCommand(room, text, sender, replier) {
    if (room !== PHOTO_REG.from) return false;
    var c = PREFIX + "사진", d = PREFIX + "사진삭제";
    if (text === d || text.indexOf(d + " ") === 0 || text.indexOf(d + REG_SEP) === 0) {
        replier.reply(photoDel(text === d ? "" : text.substring(d.length + 1)));
        return true;
    }
    if (text === c) { replier.reply(photoListText()); return true; }
    if (text.indexOf(c + " ") === 0 || text.indexOf(c + REG_SEP) === 0) {
        replier.reply(photoAdd(text.substring(c.length + 1), sender));
        return true;
    }
    return false;
}

/** 등록된 사진 응답 — 보냈으면 true */
function handlePhotoReg(text, replier, room) {
    if (PHOTO_REG.rooms.indexOf(room) === -1 && room !== PHOTO_REG.from) return false;   // 조교방에서도 (2026-12-09)
    if (!photoRegs().hasOwnProperty(text)) return false;
    // 같은 이름으로 글(/등록_·/프반_)도 있으면 글 먼저 (2026-12-11 사용자: 이지워커 설명+사진)
    var table = tableFor(room);
    if (table.hasOwnProperty(text)) sendReply(replier, table[text]);
    sendNamedMedia(replier, room, text);
    return true;
}

// ═══════════════ 점메추·저메추 (2026-12-09 사용자) ═══════════════
// 오토봇3 의 모든 방에서 메시지 전체가 "점메추"(점심 메뉴 추천)·"저메추"(저녁 메뉴 추천)면 — 앞에 / 를 붙여도 —
// 목록에서 겹치지 않게 MENU_PICK 개를 무작위로 골라 답한다. 칠 때마다 바뀐다. 이 말들은 /등록_·/사진 으로 못 넣는다(isFixed)
var MENU_PICK = 3;
var MENU_LUNCH = ["김치찌개", "된장찌개", "순두부찌개", "부대찌개", "제육볶음", "돈까스", "칼국수", "짜장면", "짬뽕",
    "비빔밥", "순대국밥", "돼지국밥", "물냉면", "비빔냉면", "쌀국수", "김밥 + 라면", "오므라이스", "카레라이스", "우동",
    "초밥", "햄버거", "샌드위치", "규동", "마라탕", "갈비탕", "설렁탕", "콩국수", "떡볶이", "쌈밥", "생선구이 정식",
    "닭갈비", "파스타", "볶음밥", "육개장", "백반", "제육덮밥", "오징어덮밥", "김치볶음밥", "뼈해장국", "회덮밥"];
var MENU_DINNER = ["삼겹살", "치킨", "피자", "족발", "보쌈", "곱창", "막창", "모둠회", "소고기", "양꼬치", "닭볶음탕",
    "감자탕", "찜닭", "해물탕", "아귀찜", "낙곱새", "훠궈", "샤브샤브", "스테이크", "돼지갈비", "닭한마리", "부대찌개",
    "마라샹궈", "오리고기", "곱창전골", "쭈꾸미볶음", "장어구이", "수육", "김치찜", "생선구이", "라멘", "짜장면 + 탕수육",
    "떡볶이 + 튀김", "닭발", "육회", "대패삼겹살", "쌈밥 정식", "파스타", "초밥", "돈까스"];
var MENU_WORDS = { "점메추": { title: "🍱 점심 메뉴 추천", list: MENU_LUNCH }, "저메추": { title: "🍽️ 저녁 메뉴 추천", list: MENU_DINNER } };

/** 점메추·저메추 — 답할 말 (아니면 null) */
function menuText(text) {
    var w = String(text || "").trim();
    if (w.charAt(0) === "/") w = w.substring(1);
    if (!MENU_WORDS.hasOwnProperty(w)) return null;
    var m = MENU_WORDS[w], pool = m.list.slice(), lines = [];
    for (var i = 0; i < MENU_PICK && pool.length; i++) {
        var k = Math.floor(Math.random() * pool.length);
        lines.push((i + 1) + ". " + pool[k]);
        pool.splice(k, 1);
    }
    return m.title + "\n" + lines.join("\n");
}

function isFixed(trigger, kind) {
    if (FIXED_MEDIA.hasOwnProperty(trigger)) return true;
    if (menuText(trigger) !== null) return true;                  // 점메추·저메추
    var rooms = [], seen = {}, i, j;
    if (kind) {
        rooms = kind.rooms;
    } else {
        for (i = 0; i < REG_KINDS.length; i++) {
            for (j = 0; j < REG_KINDS[i].rooms.length; j++) rooms.push(REG_KINDS[i].rooms[j]);
        }
    }
    for (i = 0; i < rooms.length; i++) {
        if (seen[rooms[i]]) continue;
        seen[rooms[i]] = true;
        var t = tableFor(rooms[i], false);
        if (t.hasOwnProperty(trigger)) return true;
        if (t.hasOwnProperty(CONTAIN_MARK + trigger)) return true;
    }
    return false;
}

function isArray(v) {
    return Object.prototype.toString.call(v) === "[object Array]";
}

/**
 * 응답을 내보낸다.
 * 데이터의 값이 **목록**이면 메시지를 나눠서 여러 개로 보낸다.
 *   "트리거": "한 줄"              → 메시지 1개
 *   "트리거": ["첫 개", "둘째 개"]  → 메시지 2개
 */
function sendReply(replier, value) {
    if (isArray(value)) {
        for (var i = 0; i < value.length; i++) {
            var one = String(value[i]);
            if (!one) continue;
            try { replier.reply(one); } catch (e) {}
        }
        return;
    }
    replier.reply(String(value));
}

/** 쿨다운을 묶는 기준 — 목록이든 한 줄이든 같은 내용이면 같은 값이 나오게 */
function replyKey(value) {
    return isArray(value) ? value.join("\u0000") : String(value);
}

function triggersOf(table) {
    var keys = [], k;
    for (k in table) if (table.hasOwnProperty(k)) keys.push(k);
    keys.sort();
    return keys;
}

// ── 포함 트리거 쿨다운 ──
// 앱이 살아 있는 동안만 기억한다. 재시작하면 초기화되는데, 그래도 상관없다.
var containAt = {};

/**
 * 포함 트리거가 지금 응답해도 되는지.
 * 묶는 기준(what)은 트리거 이름이 아니라 "내보낼 내용" 이다 —
 * 질문·궁금 처럼 여러 낱말이 같은 안내를 가리키면 쿨다운을 함께 쓴다.
 */
function containReady(room, what) {
    var id = room + "|" + what;
    var now = new Date().getTime();
    var prev = containAt[id] || 0;
    if (now - prev < CONTAIN_COOL_MIN * 60 * 1000) return false;
    containAt[id] = now;
    return true;
}

/** 메시지 안에 들어 있기만 해도 되는 트리거를 찾는다. 없으면 null */
function findContain(table, text) {
    var keys = triggersOf(table);
    for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (key.charAt(0) !== CONTAIN_MARK) continue;
        var word = key.substring(1);
        if (word && text.indexOf(word) !== -1) return key;
    }
    return null;
}

// ═══════════════ 사람 구분 · 닉변 감지 (2026-11-13) ═══════════════
// 사건봇·루나봇에 있던 것을 그대로 옮겼다. 카톡 알림에는 회원 ID 가 없어서,
// 메신저봇R API2 가 주는 author.hash 로 사람을 구분한다 (로더가 who.hash 로 넘긴다).
// ★ hash 는 절대 화면에 보여주지 않는다. 보이는 건 그 사람이 처음 쓰던 대화명뿐이다.
// hash 가 없는 앱·옛 로더에서는 아무것도 기록하지 않는다 (닉변 감지가 동작하지 않을 뿐, 나머지는 그대로).

var HASH_PREFIX = "#h:";
var NICK_HIST_MAX = 10;    // 한 사람당 남겨 둘 대화명 개수 (첫 이름은 늘 남긴다)
var NICK_LIST_MAX = 30;    // /닉변감지 에 한 번에 보여줄 사람 수
// 이 방에서 /닉변감지 를 치면 다른 방의 기록을 보여준다 — 조교방은 관리할 필요가 없어서 사담방을 본다 (2026-12-06 사용자)
var NICK_VIEW_FROM = { "오토워커 조교방": "오토3" };
function nickViewRoom(room) {
    return NICK_VIEW_FROM.hasOwnProperty(room) ? NICK_VIEW_FROM[room] : room;
}
/** 다른 방 기록을 보여줄 땐 머리글에 그 방 이름을 붙인다 */
function nickViewLabel(room, txt) {
    var nr = nickViewRoom(room);
    if (!txt || nr === room) return txt;
    return String(txt).replace("🕵️ 닉변 감지", "🕵️ 닉변 감지 [" + roomLabel(nr) + "]");
}

var PEOPLE = null;         // { "#h:해시": { name: 최초 대화명, last: 최근 대화명, at: 바뀐 시각, hist: [이름…] } }
var ROOM_PEOPLE = null;    // { 방이름: { "#h:해시": true } } — 그 방에서 말한 적 있는 사람
var lastPeopleErr = null;
var peopleDirty = false;
var peopleSaving = false;

function loadPeople() {
    if (PEOPLE !== null) return;
    PEOPLE = {};
    ROOM_PEOPLE = {};
    if (!PEOPLE_FILE) return;
    try {
        var t = fileRead(PEOPLE_FILE);
        if (t) {
            var o = JSON.parse(String(t));
            if (o && typeof o === "object") {
                PEOPLE = o.people || {};
                ROOM_PEOPLE = o.rooms || {};
            }
        }
    } catch (e) { lastPeopleErr = String(e); }
}

// 저장은 백그라운드로 — 메시지 흐름에서 파일을 붙들지 않는다 (철칙)
function savePeople() {
    if (!PEOPLE_FILE || peopleSaving) return;
    peopleSaving = true;
    try {
        fileWrite(PEOPLE_FILE, JSON.stringify({ people: PEOPLE, rooms: ROOM_PEOPLE }));
        peopleDirty = false;
        lastPeopleErr = null;
    } catch (e) { lastPeopleErr = String(e); }
    peopleSaving = false;
}

function addNickHistory(p, newName) {
    if (!p.hist || !p.hist.length) {
        p.hist = [p.name];
        if (p.last && p.last !== p.name) p.hist.push(p.last);
    }
    if (p.hist[p.hist.length - 1] !== newName) { nickAddChg(p, p.hist[p.hist.length - 1], newName); p.hist.push(newName); }
    // 첫 이름은 남기고 오래된 중간 이름부터 버린다
    while (p.hist.length > NICK_HIST_MAX) p.hist.splice(1, 1);
}

/** 이 메시지를 보낸 사람을 적어 둔다. hash 가 없으면 아무것도 하지 않는다. */
function seePerson(room, sender, who) {
    var h = "";
    try { h = who && who.hash ? String(who.hash) : ""; } catch (e) { h = ""; }
    if (!h || h === "null" || h === "undefined") return;

    loadPeople();
    var name = String(sender);
    var key = HASH_PREFIX + h;
    var p = PEOPLE[key], changed = false;

    if (!p) {
        PEOPLE[key] = { name: name, last: name, at: new Date().getTime() };
        changed = true;
    } else if (p.last !== name) {
        addNickHistory(p, name);
        p.last = name;
        p.at = new Date().getTime();
        changed = true;
    }

    if (!ROOM_PEOPLE[room]) ROOM_PEOPLE[room] = {};
    if (!ROOM_PEOPLE[room][key]) { ROOM_PEOPLE[room][key] = true; changed = true; }

    if (changed) {
        peopleDirty = true;
        if (!peopleSaving) runAsync(savePeople);
    }
}

/** 처음 이름 → … → 지금 이름 */
function nickChain(p) {
    var chain = (p.hist && p.hist.length) ? p.hist.slice(0) : [p.name, p.last];
    if (chain[0] !== p.name) chain.unshift(p.name);
    if (p.last && chain[chain.length - 1] !== p.last) chain.push(p.last);
    var out = [];
    for (var i = 0; i < chain.length; i++) {
        if (chain[i] && (!out.length || out[out.length - 1] !== chain[i])) out.push(String(chain[i]));
    }
    return out;
}

function nickWatchText(room) {
    loadPeople();
    var inRoom = ROOM_PEOPLE[room] || {};
    var recs = [], k;
    for (k in PEOPLE) {
        if (!PEOPLE.hasOwnProperty(k) || !inRoom[k]) continue;
        recs.push({ hist: nickChain(PEOPLE[k]), chg: PEOPLE[k].chg, at: PEOPLE[k].at });
    }
    var byDay = nickByDayText(recs);
    if (byDay) return byDay;
    var seen = 0;
    for (k in inRoom) if (inRoom.hasOwnProperty(k)) seen++;
    return "🕵️ 닉변 감지\n아직 대화명을 바꾼 사람이 없어요." +
        (seen ? "\n(이 방에서 지켜보는 사람 " + seen + "명)"
              : "\n(아직 아무도 말하지 않았거나, 이 앱이 사람 구분 값을 주지 않습니다)");
}

// ── /닉변감지 를 날짜별로 (2026-12-06 사용자: 날짜별로 구별해서 — 오토봇3 의 모든 방) ──
// 대화명이 바뀔 때마다 chg 에 { at, from, to } 를 남기고, 바뀐 날(한국 시간)끼리 묶어 최근 날부터 보여준다.
// 이 기능 전에 바뀐 이름은 날짜를 모르므로 ① chg 가 없는 사람은 마지막으로 바꾼 날(at)에 전체 이름을,
// ② chg 가 있는 사람은 날짜 없는 앞부분 이름을 첫 날짜 줄 앞에 붙인다.
var NICK_CHG_MAX = 20;     // 한 사람당 남겨 둘 바뀐 날짜 기록
var NICK_DAY_MAX = 40;     // /닉변감지 에 보여줄 줄 수 (날짜 머리글 빼고)
var NICK_WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function nickAddChg(rec, from, to) {
    if (!rec.chg) rec.chg = [];
    rec.chg.push({ at: new Date().getTime(), from: String(from), to: String(to) });
    while (rec.chg.length > NICK_CHG_MAX) rec.chg.shift();
}

/** "12/6 (일)" — 한국 시간 */
function nickDayLabel(ms) {
    var d = new Date(Number(ms) + 9 * 3600000);
    return (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + " (" + NICK_WEEK[d.getUTCDay()] + ")";
}

/** recs: [{ hist: [이름…], chg: [{at, from, to}], at }] → 날짜별 글. 바꾼 사람이 없으면 null */
function nickByDayText(recs) {
    var ev = [], people = 0, i, j;
    for (i = 0; i < recs.length; i++) {
        var r = recs[i] || {}, hist = r.hist || [], chg = r.chg || [];
        if (hist.length < 2 && !chg.length) continue;
        people++;
        if (!chg.length) { ev.push({ at: Number(r.at || 0), names: hist.slice(0) }); continue; }
        var pre = [], idx = hist.length - 1 - chg.length;
        if (idx > 0 && hist[idx] === chg[0].from) pre = hist.slice(0, idx);
        var cur = null, first = true;
        for (j = 0; j < chg.length; j++) {
            var c = chg[j], day = nickDayLabel(c.at);
            if (cur && cur.day === day && cur.names[cur.names.length - 1] === c.from) {
                cur.names.push(c.to);
                cur.at = Number(c.at);
            } else {
                cur = { day: day, at: Number(c.at), names: (first ? pre : []).concat([c.from, c.to]) };
                first = false;
                ev.push(cur);
            }
        }
    }
    if (!ev.length) return null;
    ev.sort(function (a, b) { return b.at - a.at; });
    var lines = [], lastDay = null, shown = 0;
    for (i = 0; i < ev.length && shown < NICK_DAY_MAX; i++) {
        var dl = ev[i].day || nickDayLabel(ev[i].at);
        if (dl !== lastDay) { lines.push((lastDay ? "\n" : "") + "📅 " + dl); lastDay = dl; }
        lines.push("• " + ev[i].names.join(" → "));
        shown++;
    }
    return "🕵️ 닉변 감지 (" + people + "명)\n" + lines.join("\n") +
        (ev.length > shown ? "\n… 외 " + (ev.length - shown) + "건" : "");
}

// ═══════════════ 대화 기록 ═══════════════

var LOGS = null;        // { 방이름: [ {t,s,m}, ... ] }
var logSinceFlush = 0;
var logDirty = false;

function logTime() {
    var d = new Date(), h = d.getHours(), ap = h < 12 ? "오전" : "오후";
    var hh = h % 12; if (hh === 0) hh = 12;
    var mm = d.getMinutes(); if (mm < 10) mm = "0" + mm;
    return ap + " " + hh + ":" + mm;
}

function loadLogs() {
    if (LOGS) return LOGS;
    LOGS = {};
    if (LOG_FILE) {
        try {
            var s = fileRead(LOG_FILE);
            if (s) {
                var o = JSON.parse(s);
                if (o && typeof o === "object") LOGS = o;
            }
        } catch (e) {}
    }
    return LOGS;
}

var logSaving = false;     // 저장 스레드가 이미 도는 중인지
var lastLogErr = null;     // 마지막 저장 실패 (진단용)

function saveLogs() {
    if (!LOG_FILE) return;
    if (logSaving) return;          // 같은 파일에 둘이 동시에 쓰면 파일이 깨진다
    logSaving = true;
    try {
        fileWrite(LOG_FILE, JSON.stringify(loadLogs()));
        logDirty = false;
        lastLogErr = null;
    } catch (e) {
        lastLogErr = String(e);
    }
    logSaving = false;
}

function logMessage(room, sender, msg) {
    if (LOG_ROOMS.indexOf(room) === -1) return;
    var all = loadLogs();
    if (!all[room]) all[room] = [];
    all[room].push({ t: logTime(), s: String(sender), m: String(msg) });
    while (all[room].length > LOG_MAX) all[room].shift();

    logDirty = true;
    logSinceFlush++;
    // 저장은 파일 전체를 다시 쓰는 방식이라 자주 하면 손해다.
    // 개수로 끊고, 쓰기는 백그라운드에서 한다.
    //
    // ※ 세는 값을 "여기서 바로" 0 으로 되돌린다.
    //   저장이 끝난 뒤에 되돌리면, 저장이 도는 동안 들어온 메시지마다 스레드가
    //   새로 만들어져 수십 개가 쌓인다. 각 스레드가 기록 전체를 문자열로 만들어
    //   메모리를 잡아먹고, 같은 파일에 동시에 써서 파일이 깨진다.
    //   스레드를 더 못 만들면 runAsync 가 그 자리에서 실행해 봇이 멈춘다.
    if (logSinceFlush >= LOG_FLUSH_EVERY && !logSaving) {
        logSinceFlush = 0;
        runAsync(saveLogs);
    }
}

/** "오후 3:24" → 자정부터의 분. 못 읽으면 -1 */
function timeToMin(s) {
    var t = String(s).replace(/^\s+|\s+$/g, "");
    var pm = t.indexOf("오후") !== -1;
    var am = t.indexOf("오전") !== -1;
    var m = t.match(/(\d{1,2})\s*[:시]\s*(\d{1,2})/);
    if (!m) {
        // "1530" 처럼 붙여 쓴 경우
        var m2 = t.match(/(\d{1,2})(\d{2})\s*$/);
        if (!m2) return -1;
        m = m2;
    }
    var h = Number(m[1]), mi = Number(m[2]);
    if (h > 23 || mi > 59) return -1;
    if (pm && h < 12) h += 12;
    if (am && h === 12) h = 0;
    return h * 60 + mi;
}

/**
 * targetRoom 의 보관 기록을 보여준다.
 * around 가 있으면 그 시각 앞뒤 LOG_NEAR_MIN 분만 추린다 (삭제된 메시지 찾기용).
 */
function logText(targetRoom, around) {
    var all = loadLogs();
    var list = all[targetRoom] || [];
    if (list.length === 0) {
        return "📭 「" + targetRoom + "」 기록이 아직 없어요.\n" +
            "(봇이 켜진 뒤에 오는 메시지부터 쌓입니다)";
    }

    var head, picked = [], i, e;

    if (around) {
        var want = timeToMin(around);
        if (want < 0) {
            return "시각을 못 읽었어요: 「" + around + "」\n" +
                "예) " + PREFIX + "삭제내역1 3:24  /  " + PREFIX + "삭제내역1 오후 3:24";
        }
        // 오전/오후를 안 쓰고 12시 이하로 적었으면 양쪽 다 본다 (3:24 → 오전·오후 둘 다)
        var wants = [want];
        if (String(around).indexOf("오전") === -1 && String(around).indexOf("오후") === -1 &&
            want < 12 * 60) {
            wants.push(want + 12 * 60);
        }
        for (i = 0; i < list.length; i++) {
            var mm = timeToMin(list[i].t);
            if (mm < 0) continue;
            for (var wi = 0; wi < wants.length; wi++) {
                if (Math.abs(mm - wants[wi]) <= LOG_NEAR_MIN) { picked.push(list[i]); break; }
            }
        }
        if (picked.length === 0) {
            return "📭 그 시각 근처(±" + LOG_NEAR_MIN + "분)에 기록된 메시지가 없어요.";
        }
        if (picked.length > LOG_SHOW * 2) picked = picked.slice(picked.length - LOG_SHOW * 2);
        head = "🗂️ 「" + targetRoom + "」 " + around + " 앞뒤 " + LOG_NEAR_MIN + "분 (" +
            picked.length + "개)";
    } else {
        var start = list.length > LOG_SHOW ? list.length - LOG_SHOW : 0;
        for (i = start; i < list.length; i++) picked.push(list[i]);
        head = "🗂️ 「" + targetRoom + "」 최근 " + picked.length + "개" +
            " (보관 " + list.length + "/" + LOG_MAX + ")";
    }

    var out = head + "\n─────────────";
    for (i = 0; i < picked.length; i++) {
        e = picked[i];
        var m = String(e.m).replace(/\n/g, " ");
        if (m.length > 60) m = m.substring(0, 60) + "…";
        out += "\n" + e.t + " " + e.s + ": " + m;
    }
    out += "\n─────────────\n" +
        "※ 어느 게 삭제됐는지는 표시되지 않습니다 (카톡이 봇에게 알려주지 않음).\n" +
        "  방에서 「삭제된 메시지입니다」가 보이는 시각으로 대조하세요.";
    return out;
}

// ═══════════════ 매일 대화 요약 (2026-12-03) ═══════════════
// SUMMARY_ROOMS 의 대화를 날짜별로 모아 두었다가(폰 파일 SUMMARY_FILE), 날짜가 바뀐 뒤 그 방의 첫 메시지 때
// 전날 것을 깃헙 chats/방이름-날짜.txt 로 올린다 → 벽타기 워크플로우가 rooms/방이름/ 페이지를 갱신하고 원본은 지운다.
// 올리기는 백그라운드(ghPutFile)에서만 한다. 못 올리면 SUMMARY_RETRY_MIN 분 뒤 다음 메시지 때 다시 한다.
// 시각·날짜는 한국 시간으로 직접 계산한다 (엔진의 getHours 시간대가 어긋난 단말기가 있었다 — 게임봇 알림에서 겪음).
// "/" 로 시작하는 명령은 모으지 않는다 (토큰을 넣는 /오토3토큰 도 그래서 안 남는다).

var SUM = null;           // { days: { 방: {date, lines} }, pend: { "방|날짜": {room, date, lines} }, last: { 방: {...} } }
var sumSince = 0;         // 마지막 저장 뒤 쌓인 줄 수
var sumSaving = false;
var sumDirty = false;
var sumBusy = {};         // 올리는 중인 "방|날짜"
var sumLastTry = 0;
var sumTok = null;        // 토큰 (null = 아직 안 읽음)
var lastSumErr = null;
var sumReplier = {};      // 방 → 마지막으로 메시지가 온 replier (먼저 말 걸기가 안 될 때 예비)
var sumClock = "";        // 켠 시계 종류 ("" = 못 켬)
var sumTickAt = 0;        // 시계가 마지막으로 돈 때

function sumPath(name) {
    if (BASE_DIR) return BASE_DIR + "/" + name;
    return BASE_DIR === "" ? name : null;   // StarLight 판은 이름만 (data 폴더)
}

function kstPad(n) { return n < 10 ? "0" + n : String(n); }

/** 한국 날짜 "2026-12-03" */
function kstDateOf(ms) {
    var d = new Date(ms + 9 * 3600000);
    return d.getUTCFullYear() + "-" + kstPad(d.getUTCMonth() + 1) + "-" + kstPad(d.getUTCDate());
}

/** 한국 시각 "오후 3:24" (카톡 내보내기와 같은 꼴) */
function kstClockOf(ms) {
    var d = new Date(ms + 9 * 3600000), h = d.getUTCHours();
    var hh = h % 12; if (hh === 0) hh = 12;
    return (h < 12 ? "오전 " : "오후 ") + hh + ":" + kstPad(d.getUTCMinutes());
}

function sumSafe(room) { return String(room).replace(/[\\\/:*?"<>|]/g, "_"); }

function sumPageUrl(room) { return SUMMARY_PAGE_BASE + encodeURIComponent(sumSafe(room)) + "/"; }

function ghContentsUrl(path) {
    var segs = String(path).split("/");
    for (var i = 0; i < segs.length; i++) segs[i] = encodeURIComponent(segs[i]);
    return "https://api.github.com/repos/" + SUMMARY_REPO + "/contents/" + segs.join("/");
}

/** 문자열 → UTF-8 → Base64 (깃헙 Contents API 는 내용을 Base64 로 받는다) */
function b64utf8(str) {
    var T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    var bytes = [], i, c;
    str = String(str);
    for (i = 0; i < str.length; i++) {
        c = str.charCodeAt(i);
        if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
            var d2 = str.charCodeAt(i + 1);
            if (d2 >= 0xdc00 && d2 <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d2 - 0xdc00); i++; }
        }
        if (c < 0x80) bytes.push(c);
        else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    var out = [], n = bytes.length;
    for (i = 0; i < n; i += 3) {
        var b0 = bytes[i], b1 = i + 1 < n ? bytes[i + 1] : -1, b2 = i + 2 < n ? bytes[i + 2] : -1;
        out.push(T.charAt(b0 >> 2) + T.charAt(((b0 & 3) << 4) | (b1 < 0 ? 0 : b1 >> 4)) +
            (b1 < 0 ? "=" : T.charAt(((b1 & 15) << 2) | (b2 < 0 ? 0 : b2 >> 6))) +
            (b2 < 0 ? "=" : T.charAt(b2 & 63)));
    }
    return out.join("");
}

/** 토큰류는 남기지 않는다 */
function sumScrub(s) {
    return String(s)
        .replace(/github_pat_[A-Za-z0-9_]{20,}/g, "[비밀토큰]")
        .replace(/gh[pousr]_[A-Za-z0-9]{20,}/g, "[비밀토큰]")
        .replace(/sk-ant-[A-Za-z0-9_\-]{20,}/g, "[비밀토큰]")
        .replace(/sk-[A-Za-z0-9]{30,}/g, "[비밀토큰]");
}

function sumIsAdmin(sender) {
    for (var i = 0; i < SUMMARY_ADMINS.length; i++) {
        if (SUMMARY_ADMINS[i] && String(sender).indexOf(SUMMARY_ADMINS[i]) !== -1) return true;
    }
    return false;
}

function sumLoad() {
    if (SUM) return SUM;
    SUM = { days: {}, pend: {}, last: {}, upAt: {}, sentN: {}, said: {}, notice: {}, noticeLast: {} };
    var p = sumPath(SUMMARY_FILE);
    if (p) {
        try {
            var s = fileRead(p);
            if (s) {
                var o = JSON.parse(s);
                if (o && typeof o === "object") {
                    SUM.days = o.days || {};
                    SUM.pend = o.pend || {};
                    SUM.last = o.last || {};
                    SUM.upAt = o.upAt || {};            // 방 → 마지막으로 올리기에 성공한 때
                    SUM.sentN = o.sentN || {};          // "방|날짜" → 그날 몇 줄까지 올렸는지
                    SUM.said = o.said || {};            // 방 → 마지막 알림 때의 upAt (그 뒤 새로 올린 게 없으면 안 알린다)
                    SUM.notice = o.notice || {};        // 방 → 지금 차례 { slot, prep, tryAt, fail, paths, checkAt, gone, sent }
                    SUM.noticeLast = o.noticeLast || {}; // 방 → 마지막 알림 { label, at, ok }
                }
            }
        } catch (e) { lastSumErr = "기록 파일을 못 읽음: " + e; }
    }
    return SUM;
}

/** 폰에 저장 (백그라운드). 저장하는 동안 또 바뀌면 끝난 뒤 한 번 더 쓴다 */
function sumSave() {
    var p = sumPath(SUMMARY_FILE);
    if (!p) return;
    sumDirty = true;
    if (sumSaving) return;
    sumSaving = true;
    runAsync(function () {
        try {
            while (sumDirty) {
                sumDirty = false;
                if (!fileWrite(p, JSON.stringify(sumLoad()))) lastSumErr = "폰에 저장을 못 했어요";
            }
        } catch (e) { lastSumErr = "저장: " + e; }
        sumSaving = false;
    });
}

function sumToken() {
    if (sumTok === null) {
        var p = sumPath(SUMMARY_TOKEN_FILE), t = p ? fileRead(p) : null;
        sumTok = t ? String(t).replace(/\s+/g, "") : "";
    }
    return sumTok;
}

/** 날짜가 바뀌었으면 전날 기록을 올릴 차례(pend)로 넘기고 오늘 기록을 새로 연다 → 오늘 기록 */
function sumRoll(room, now) {
    var all = sumLoad();
    var today = kstDateOf(now);
    var day = all.days[room];
    if (!day || day.date !== today) {
        if (day && day.lines && day.lines.length > 0) {
            all.pend[room + "|" + day.date] = { room: room, date: day.date, lines: day.lines };
            // 너무 오래 못 올린 날은 버린다 (폰 파일이 끝없이 커지지 않게)
            var old = kstDateOf(now - SUMMARY_KEEP_DAYS * 86400000);
            for (var k in all.pend) {
                if (all.pend.hasOwnProperty(k) && all.pend[k].date < old) delete all.pend[k];
            }
        }
        day = all.days[room] = { date: today, lines: [] };
        sumSave();
    }
    return day;
}

/** 요약에서 뺄 사람인가 (SUMMARY_SKIP_SENDERS) */
function sumSkipSender(sender) {
    var flat = String(sender || "").replace(/\s+/g, "");
    for (var i = 0; i < SUMMARY_SKIP_SENDERS.length; i++) {
        if (flat.indexOf(String(SUMMARY_SKIP_SENDERS[i]).replace(/\s+/g, "")) !== -1) return true;
    }
    return false;
}

/** 올릴 글 — 요약에서 뺄 사람의 줄은 여기서도 거른다 (이 기능 전에 모아 둔 줄) */
function sumText(lines) {
    var out = [];
    for (var i = 0; i < lines.length; i++) {
        var m = /^\[([^\]]*)\] \[/.exec(String(lines[i]));
        if (m && sumSkipSender(m[1])) continue;
        out.push(lines[i]);
    }
    return out.join("\n") + "\n";
}

/** 메시지 하나를 그날 기록에 더한다 (올리기는 시계가 정해진 때에만 한다 — 메시지로는 안 올린다) */
function sumNote(room, sender, msg, replier) {
    if (SUMMARY_ROOMS.indexOf(room) === -1) return;
    if (replier) sumReplier[room] = replier;
    if (sumSkipSender(sender)) return;
    var now = new Date().getTime();
    var day = sumRoll(room, now);
    var text = String(msg);
    if (text.replace(/^\s+/, "").charAt(0) !== PREFIX && day.lines.length < SUMMARY_DAY_MAX) {
        day.lines.push(sumScrub("[" + sender + "] [" + kstClockOf(now) + "] " + text));
        if (++sumSince >= SUMMARY_FLUSH_EVERY) { sumSince = 0; sumSave(); }
    }
}

/** 못 올린 날이 있으면 올린다 (백그라운드) */
function sumKick(now) {
    if (now - sumLastTry < SUMMARY_RETRY_MIN * 60000) return;
    var all = sumLoad(), keys = [];
    for (var k in all.pend) {
        if (all.pend.hasOwnProperty(k) && !sumBusy[k]) keys.push(k);
    }
    if (keys.length === 0) return;
    sumLastTry = now;
    var tok = sumToken();
    if (!tok) { lastSumErr = "요약 토큰이 없어요 (/오토3토큰)"; return; }
    keys.sort();
    for (var i = 0; i < keys.length; i++) sumPutDay(all.pend[keys[i]], tok, null);
}

/** 하루치를 chats/방-날짜.txt 로 올린다. 다 되면 done(ok, code, note) */
function sumChatPath(room, date) { return "chats/" + sumSafe(room) + "-" + date + ".txt"; }

function sumPutDay(p, tok, done) {
    var key = p.room + "|" + p.date;
    sumBusy[key] = true;
    var path = sumChatPath(p.room, p.date);
    ghPutFile(path, sumText(p.lines), "요약: " + p.room + " " + p.date, tok,
        function (ok, code, note) {
            sumBusy[key] = false;
            var all = sumLoad();
            all.last[p.room] = { date: p.date, ok: ok, code: code, n: p.lines.length, at: new Date().getTime() };
            if (ok) {
                if (all.pend[key] === p) delete all.pend[key];
                all.upAt[p.room] = new Date().getTime();
                all.sentN[key] = p.lines.length;
                lastSumErr = null;
            } else {
                lastSumErr = "올리기 실패 " + p.date + " (HTTP " + code + ")" +
                    (note ? " " + String(note).substring(0, 80) : "");
            }
            sumSave();
            if (done) done(ok, code, note);
        });
}

// ── 정해진 시각에 올리고 알리기 (2026-12-03 사용자: 아침 9시·오후 3시, 그 시간까지 정리된 걸로) ──
// 알릴 시각 SUMMARY_PREP_MIN 분 전: 밀린 날 + 오늘 지금까지의 대화를 올린다 (오늘 것은 지난번보다 늘었을 때만).
// 알릴 시각부터: 올린 chats/ 파일이 깃헙에서 지워지면(= 정리 끝) 알린다. SUMMARY_WAIT_MIN 분이 지나면 그냥 알린다.
// 지난 알림 뒤로 새로 올린 게 없으면(대화가 없었으면) 알리지 않는다. 폰이 그 시간에 잠들어 있었으면 깨어난 뒤
// 기다리는 시간 안에서만 이어서 한다. 하는 일은 전부 백그라운드(시계·스레드·fetch)다.

/** 오늘(한국) 그 "HH:MM" 의 ms */
function kstTodayAt(now, hhmm) {
    var dayStart = Math.floor((now + 9 * 3600000) / 86400000) * 86400000 - 9 * 3600000;
    var p = String(hhmm).split(":");
    return dayStart + Number(p[0]) * 3600000 + Number(p[1] || 0) * 60000;
}

/** 지금 맡은 차례 { key, at, label } — 없으면 null */
function sumActiveSlot(now) {
    for (var i = 0; i < SUMMARY_NOTICE_TIMES.length; i++) {
        var at = kstTodayAt(now, SUMMARY_NOTICE_TIMES[i]);
        if (now >= at - SUMMARY_PREP_MIN * 60000 && now < at + (SUMMARY_WAIT_MIN + 10) * 60000) {
            var d = new Date(at + 9 * 3600000), h = d.getUTCHours(), m = d.getUTCMinutes();
            var label = (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + " " + (h < 12 ? "오전 " : "오후 ") +
                (h % 12 === 0 ? 12 : h % 12) + "시" + (m ? " " + m + "분" : "");
            return { key: kstDateOf(at) + " " + SUMMARY_NOTICE_TIMES[i], at: at, label: label };
        }
    }
    return null;
}

/** 밀린 날 + 오늘 지금까지를 올린다. 올린 파일 경로는 st.paths 에 */
function sumPrepare(room, now, st) {
    var all = sumLoad();
    var day = sumRoll(room, now);
    st.prep = true;
    st.tryAt = now;
    st.fail = false;
    var tok = sumToken();
    if (!tok) { lastSumErr = "요약 토큰이 없어요 (/오토3토큰)"; return; }
    var jobs = [], k;
    for (k in all.pend) {
        if (!all.pend.hasOwnProperty(k) || all.pend[k].room !== room || sumBusy[k]) continue;
        // 그날을 이미 끝까지 올렸으면(지난 차례에 그날 대화를 다 올렸다) 다시 올리지 않는다 — 정리를 또 돌리지 않게
        if ((all.sentN[k] || 0) === all.pend[k].lines.length) { delete all.pend[k]; continue; }
        jobs.push(all.pend[k]);
    }
    var tk = room + "|" + day.date;
    if (day.lines.length > 0 && (all.sentN[tk] || 0) !== day.lines.length && !sumBusy[tk]) {
        jobs.push({ room: room, date: day.date, lines: day.lines.slice() });
    }
    for (var i = 0; i < jobs.length; i++) {
        (function (p) {
            sumPutDay(p, tok, function (ok) {
                if (ok) {
                    var path = sumChatPath(p.room, p.date);
                    if (st.paths.indexOf(path) === -1) st.paths.push(path);
                    st.gone = false;
                } else st.fail = true;
                sumSave();
            });
        })(jobs[i]);
    }
    sumSave();
}

/** 올린 파일이 다 지워졌는지(= 정리 끝) 본다 → done(true/false) */
function sumCheckGone(paths, tok, done) {
    var left = paths.slice();
    function next() {
        if (left.length === 0) { done(true); return; }
        ghExists(left.shift(), tok, function (ex) {
            if (ex === false) next(); else done(false);
        });
    }
    next();
}

/** 그 방에 알린다 (먼저 말 걸기 → 안 되면 그 방 마지막 메시지의 replier) */
function sumSay(room, text) {
    if (platSend(room, text)) return true;
    try { var rp = sumReplier[room]; if (rp) { rp.reply(String(text)); return true; } } catch (e) {}
    return false;
}

function sumAnnounce(room, st, slot, done) {
    var all = sumLoad();
    var text = "📝 대화 요약이 업데이트됐어요 (" + slot.label + "까지)\n" + sumPageUrl(room) +
        (done ? "" : "\n(아직 정리 중이면 잠시 뒤 새로고침해 주세요)");
    var ok = sumSay(room, text);
    all.noticeLast[room] = { label: slot.label, at: new Date().getTime(), ok: ok };
    if (!ok) { lastSumErr = roomLabel(room) + " 에 요약 알림을 못 보냈어요 (그 방에서 한 번 말이 오가면 보낼 길이 생겨요)"; return false; }
    st.sent = true;
    all.said[room] = all.upAt[room] || 0;
    sumSave();
    return true;
}

/** 시계가 SUMMARY_TICK_SEC 마다 부른다 */
function sumTick(now) {
    sumTickAt = now;
    var slot = sumActiveSlot(now);
    if (!slot) return;
    var all = sumLoad();
    for (var i = 0; i < SUMMARY_ROOMS.length; i++) {
        var room = SUMMARY_ROOMS[i];
        var st = all.notice[room];
        if (!st || st.slot !== slot.key) {
            st = all.notice[room] = { slot: slot.key, prep: false, tryAt: 0, fail: false, paths: [], checkAt: 0, gone: false, sent: false };
            sumSave();
        }
        if (st.sent) continue;
        var deadline = slot.at + SUMMARY_WAIT_MIN * 60000;
        // ① 올리기 — 차례마다 한 번, 실패했으면 몇 분 뒤 다시 (기다리는 시간 안에서)
        if (!st.prep) { sumPrepare(room, now, st); continue; }
        if (st.fail && now - st.tryAt >= SUMMARY_CHECK_MIN * 60000 && now < deadline) { sumPrepare(room, now, st); continue; }
        // ② 알리기 — 알릴 시각부터
        if (now < slot.at) continue;
        var busy = false;
        for (var bk in sumBusy) if (sumBusy.hasOwnProperty(bk) && sumBusy[bk] && bk.indexOf(room + "|") === 0) busy = true;
        if (busy && now < deadline) continue;
        if ((all.upAt[room] || 0) <= (all.said[room] || 0)) { st.sent = true; st.skip = true; sumSave(); continue; }   // 새로 올린 게 없다
        if (st.paths.length === 0 || st.gone || now >= deadline) {
            sumAnnounce(room, st, slot, st.paths.length === 0 || st.gone);
            continue;
        }
        if (now - st.checkAt < SUMMARY_CHECK_MIN * 60000) continue;
        st.checkAt = now;
        var tok = sumToken();
        if (!tok) continue;
        (function (room, st, slot) {
            sumCheckGone(st.paths, tok, function (gone) {
                if (!gone || st.sent) return;
                st.gone = true;
                sumAnnounce(room, st, slot, true);
            });
        })(room, st, slot);
    }
}

/** "12/03 00:05" (한국 시간) */
function kstShort(ms) {
    var d = new Date(ms + 9 * 3600000);
    return kstPad(d.getUTCMonth() + 1) + "/" + kstPad(d.getUTCDate()) + " " +
        kstPad(d.getUTCHours()) + ":" + kstPad(d.getUTCMinutes());
}

/** /오토3 진단에 붙일 줄 — 요약 방이면 한 줄, 문제가 있으면 ⚠️ 줄 */
function sumDiag(room) {
    var all = sumLoad(), out = "";
    if (SUMMARY_ROOMS.indexOf(room) !== -1) {
        var day = all.days[room], last = all.last[room];
        out += "\n요약 오늘 " + (day && day.date === kstDateOf(new Date().getTime()) ? day.lines.length : 0) + "줄" +
            (last ? " · 마지막 올림 " + last.date.substring(5).replace("-", "/") + (last.ok ? " ✅" : " ❌") : "");
        var nl = all.noticeLast[room];
        out += "\n요약 알림 " + SUMMARY_NOTICE_TIMES.join("·") +
            (nl ? " · 마지막 " + nl.label + (nl.ok ? " ✅" : " ❌") : "");
        if (!sumClock) out += "\n⚠️ 요약: 시계를 못 켰어요 (정해진 시각에 올리고 알리지 못해요)";
        else if (sumTickAt && new Date().getTime() - sumTickAt > 5 * 60000) out += "\n⚠️ 요약: 시계가 " + Math.round((new Date().getTime() - sumTickAt) / 60000) + "분째 안 돌았어요";
    }
    var pend = 0;
    for (var k in all.pend) if (all.pend.hasOwnProperty(k)) pend++;
    if (!sumToken()) out += "\n⚠️ 요약: 토큰 없음 (/오토3토큰)";
    if (pend > 0) out += "\n⚠️ 요약: 못 올린 날 " + pend + "개";
    if (lastSumErr) out += "\n⚠️ 요약: " + lastSumErr;
    return out;
}

/** /오토3토큰 [토큰] — 관리자만 (아니면 조용히) */
function sumTokenCmd(arg) {
    var p = sumPath(SUMMARY_TOKEN_FILE);
    var t = String(arg || "").replace(/\s+/g, "");
    if (!t) {
        return "🔑 요약 토큰: " + (sumToken() ? "있음 ✅ (값은 비공개)" : "없음 ❌") + "\n" +
            "넣기: " + PREFIX + "오토3토큰 <토큰>\n" +
            "(chatlog 저장소 Contents 읽기/쓰기 권한 — 넣은 뒤 그 메시지는 지워 주세요)";
    }
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(t)) return "토큰 모양이 아니에요 (github_pat_… 또는 ghp_…)";
    if (!p || !fileWrite(p, t)) return "폰에 저장을 못 했어요.";
    sumTok = t;
    lastSumErr = null;
    sumLastTry = 0;
    return "✅ 요약 토큰을 저장했어요 (값은 비공개).\n방에 남은 토큰 메시지는 꼭 지워 주세요.";
}

/** /요약 · /요약올리기 — 처리했으면 true */
function sumCommand(room, text, sender, replier) {
    if (SUMMARY_ROOMS.length === 0) return false;
    if (text === PREFIX + "요약") {
        var rs = SUMMARY_ROOMS.indexOf(room) !== -1 ? [room] : SUMMARY_ROOMS, lines = [];
        for (var i = 0; i < rs.length; i++) lines.push("📝 " + roomLabel(rs[i]) + " 대화 요약\n" + sumPageUrl(rs[i]));
        replier.reply(lines.join("\n\n") + "\n(매일 오전 9시·오후 3시에 그때까지의 대화로 업데이트돼요)");
        return true;
    }
    if (text === PREFIX + "요약올리기") {
        if (!sumIsAdmin(sender)) return true;          // 관리자가 아니면 조용히
        var tok = sumToken();
        if (!tok) { replier.reply(sumTokenCmd("")); return true; }
        var all = sumLoad(), today = kstDateOf(new Date().getTime());
        var targets = SUMMARY_ROOMS.indexOf(room) !== -1 ? [room] : SUMMARY_ROOMS, sentAny = false;
        sumLastTry = 0;
        sumKick(new Date().getTime());                 // 못 올린 날도 같이
        for (var j = 0; j < targets.length; j++) {
            var day = all.days[targets[j]];
            if (!day || day.date !== today || day.lines.length === 0) {
                replier.reply("📭 " + roomLabel(targets[j]) + ": 오늘 모인 대화가 없어요.");
                continue;
            }
            if (sumBusy[targets[j] + "|" + today]) { replier.reply("⏳ " + roomLabel(targets[j]) + ": 올리는 중이에요."); continue; }
            sentAny = true;
            (function (r, n) {
                sumPutDay({ room: r, date: today, lines: day.lines.slice() }, tok, function (ok, code, note) {
                    try {
                        replier.reply(ok
                            ? "✅ " + roomLabel(r) + " 오늘 대화 " + n + "줄을 올렸어요. 2~5분 뒤 페이지가 바뀌어요\n" + sumPageUrl(r)
                            : "❌ " + roomLabel(r) + " 올리기 실패 (HTTP " + code + ")" + (note ? "\n" + String(note).substring(0, 100) : ""));
                    } catch (e) {}
                });
            })(targets[j], day.lines.length);
        }
        return true;
    }
    return false;
}

// ═══════════════ 카페 새 글 알림 (2026-12-06) ═══════════════
// 사용자: 오토봇3 에서 새 글 감지 — 새 카페(31826646) 에 글이 올라오면 오토3·오토3프프·오토워커 조교방 에 알린다 (오토2 쪽 카페봇 알림은 끈다).
// 폰에서 네이버를 직접 부르면 로그인이 거부되므로 카페봇과 같은 길을 쓴다:
//   .github/workflows/cafe-watch.yml(네이버 쿠키는 저장소 시크릿) → 비공개 cafe-watch 저장소 latest.json → 이 봇이 토큰으로 읽는다.
// 예약 실행은 몇 시간씩 건너뛰므로 CAFE.checkMin 마다 봇이 워크플로우를 깨우고 CAFE_READ_SEC 뒤에 읽는다.
// 처음(또는 CAFE.clubId 를 바꾼 뒤)엔 알리지 않고 기준 글번호만 잡는다 — 밀린 글 도배 방지.
// 보내기가 실패하면 기준을 올리지 않아 다음 확인 때 다시 보낸다. 네트워크는 전부 백그라운드(ghReq), 시계는 요약 시계를 같이 쓴다.
// 토큰은 요약 토큰(/오토3토큰)을 같이 쓴다 — 권한: chatlog Contents 읽기/쓰기 + Actions 읽기/쓰기, cafe-watch Contents 읽기
var CAFE = {
    on: true,                       // false 면 새 글 알림 전체 정지
    clubId: "31826646",             // 감시할 카페 번호 — cafe-watch.yml 의 CLUBID 와 같아야 한다
    rooms: ["오토3", "오토3프프", "오토워커 조교방"],    // 알릴 방 (조교방은 2026-12-06 사용자 추가)
    checkMin: 3,                    // 몇 분마다 확인할지
    maxNotify: 5,                   // 한 번에 보여줄 글 수 (넘으면 "외 N건")
    menuIds: []                     // 특정 게시판만 알리려면 menuId (빈 배열 = 전체)
};
var CAFE_READ_SEC = 40;             // 깨운 뒤 몇 초 뒤에 읽을지 (워크플로우가 도는 시간)
var CAFE_FEED_URL = "https://api.github.com/repos/limbj1218-cyber/cafe-watch/contents/latest.json";
var CAFE_KICK_URL = "https://api.github.com/repos/" + SUMMARY_REPO + "/actions/workflows/cafe-watch.yml/dispatches";
var CAFE_STATE_FILE = "카페상태.json";   // { clubId, lastId } (폰 파일)
var CAFE_CMD_ROOMS = ["오토워커 조교방"];   // /카페(상태)를 받는 방 — 2026-12-06 사용자: 조교방에서만

var cafeSt = null;
var cafeKickAt = 0, cafeKickCode = 0, cafeReadDue = 0, cafeBusy = false, cafeBusyAt = 0;
var cafeOkAt = 0, cafeErr = null, cafeSentN = 0, cafeName = "", cafeLast = null;
var cafeReplier = {};               // 알릴 방 → 마지막으로 메시지가 온 replier (먼저 말 걸기가 안 될 때 예비)

function cafeLoad() {
    if (cafeSt) return cafeSt;
    var p = sumPath(CAFE_STATE_FILE), t = p ? fileRead(p) : null;
    try { cafeSt = t ? JSON.parse(t) : null; } catch (e) { cafeSt = null; }
    if (!cafeSt || typeof cafeSt !== "object") cafeSt = { clubId: "", lastId: 0 };
    return cafeSt;
}

function cafeSave() {
    var p = sumPath(CAFE_STATE_FILE);
    if (p) { try { fileWrite(p, JSON.stringify(cafeSt)); } catch (e) {} }
}

function cafeArticleUrl(id) {
    return "https://cafe.naver.com/f-e/cafes/" + CAFE.clubId + "/articles/" + id;
}

function cafeWanted(a, lastId) {
    if (!a || !a.id || Number(a.id) <= lastId) return false;
    if (CAFE.menuIds.length > 0 && CAFE.menuIds.indexOf(Number(a.menuId)) === -1) return false;
    return true;
}

function cafeMessage(list) {
    var head = "📢 " + (cafeName ? cafeName + " " : "") + "카페 새글";
    if (list.length === 1) {
        var a = list[0];
        return head + "\n\n[" + String(a.menu || "") + "] " + String(a.subject) +
            "\n✍️ " + String(a.writer || "") + "\n" + cafeArticleUrl(a.id);
    }
    var shown = list.slice(0, CAFE.maxNotify);
    var out = head + " " + list.length + "건\n";
    for (var i = 0; i < shown.length; i++) {
        out += "\n[" + String(shown[i].menu || "") + "] " + String(shown[i].subject) + "\n" + cafeArticleUrl(shown[i].id) + "\n";
    }
    if (list.length > shown.length) out += "\n… 외 " + (list.length - shown.length) + "건";
    return out;
}

function cafeSay(room, text) {
    if (platSend(room, text)) return true;
    try { var rp = cafeReplier[room]; if (rp) { rp.reply(String(text)); return true; } } catch (e) {}
    return false;
}

function cafeHttpErr(what, code) {
    if (code === 401) return what + " — 토큰이 만료됐거나 틀렸어요 (/오토3토큰)";
    if (code === 403 || code === 404) return what + " — 토큰에 권한이 없어요 (HTTP " + code + ", cafe-watch 읽기·chatlog Actions 쓰기)";
    return what + " (HTTP " + code + ")";
}

/** 받은 목록으로 새 글을 알린다 */
function cafeGot(code, body) {
    if (code !== 200) { cafeErr = cafeHttpErr("목록을 못 읽었어요", code); return; }
    var j = JSON.parse(String(body));
    if (!j || !j.articles) { cafeErr = "받은 목록이 올바르지 않아요"; return; }
    if (String(j.clubId) !== String(CAFE.clubId)) {
        cafeErr = "아직 다른 카페 목록이에요 — 감시가 새 카페(" + CAFE.clubId + ")를 읽을 때까지 기다리는 중";
        return;
    }
    cafeName = String(j.cafeName || "");
    cafeOkAt = new Date().getTime();
    cafeErr = null;
    var st = cafeLoad(), list = j.articles, maxId = 0, fresh = [], i;
    for (i = 0; i < list.length; i++) if (Number(list[i].id) > maxId) maxId = Number(list[i].id);
    if (st.clubId !== String(CAFE.clubId)) {      // 처음이거나 카페를 바꿈 — 기준만 잡는다
        st.clubId = String(CAFE.clubId);
        st.lastId = maxId;
        cafeSave();
        return;
    }
    for (i = 0; i < list.length; i++) if (cafeWanted(list[i], Number(st.lastId) || 0)) fresh.push(list[i]);
    if (!fresh.length) {
        if (maxId > (Number(st.lastId) || 0)) { st.lastId = maxId; cafeSave(); }
        return;
    }
    fresh.sort(function (x, y) { return Number(x.id) - Number(y.id); });
    var text = cafeMessage(fresh), ok = 0;
    for (i = 0; i < CAFE.rooms.length; i++) if (cafeSay(CAFE.rooms[i], text)) ok++;
    cafeLast = { at: new Date().getTime(), n: fresh.length, ok: ok > 0 };
    if (!ok) { cafeErr = "새 글 알림을 못 보냈어요 — 다음 확인 때 다시 (그 방에서 한 번 말이 오가면 보낼 길이 생겨요)"; return; }
    st.lastId = maxId;
    cafeSave();
    cafeSentN += fresh.length;
}

/** 시계가 부른다 — checkMin 마다 감시를 깨우고, CAFE_READ_SEC 뒤에 목록을 읽는다 */
function cafeTick(now) {
    if (!CAFE.on || CAFE.rooms.length === 0) return;
    var tok = sumToken();
    if (!tok) { cafeErr = "토큰이 없어요 (/오토3토큰)"; return; }
    if (cafeBusy && now - cafeBusyAt > 2 * 60000) cafeBusy = false;      // 답이 안 온 채 묶이지 않게
    if (cafeReadDue && now >= cafeReadDue && !cafeBusy) {
        cafeReadDue = 0;
        cafeBusy = true;
        cafeBusyAt = now;
        ghReq("GET", CAFE_FEED_URL + "?t=" + now, tok, null, "application/vnd.github.raw", function (code, body) {
            try { cafeGot(code, body); } catch (e) { cafeErr = "목록: " + e; }
            cafeBusy = false;
        });
        return;
    }
    if (now - cafeKickAt >= CAFE.checkMin * 60000) {
        cafeKickAt = now;
        cafeReadDue = now + CAFE_READ_SEC * 1000;
        ghReq("POST", CAFE_KICK_URL, tok, '{"ref":"' + SUMMARY_BRANCH + '"}', null, function (code, body) {
            cafeKickCode = code;
            if (code !== 204) cafeErr = cafeHttpErr("새 글 확인을 못 깨웠어요", code);
        });
    }
}

function cafeAgo(ms) {
    if (!ms) return "아직 없음";
    var m = Math.round((new Date().getTime() - ms) / 60000);
    return m < 1 ? "방금" : m + "분 전";
}

/** /카페 — CAFE_CMD_ROOMS 에서만, 누구나 */
function cafeStatusText() {
    var names = [];
    for (var i = 0; i < CAFE.rooms.length; i++) names.push(roomLabel(CAFE.rooms[i]));
    return "📰 카페 새글 알림" + (cafeName ? " (" + cafeName + ")" : "") + "\n" +
        "상태: " + (CAFE.on ? "켜짐 ✅" : "꺼짐 ⏸️") + " · " + CAFE.checkMin + "분마다\n" +
        "알릴 방: " + names.join(" · ") + "\n" +
        "카페: https://cafe.naver.com/f-e/cafes/" + CAFE.clubId + "\n" +
        "마지막 확인: " + cafeAgo(cafeOkAt) +
        (cafeLast ? "\n마지막 알림: " + kstShort(cafeLast.at) + " " + cafeLast.n + "건 " + (cafeLast.ok ? "✅" : "❌") : "") +
        (cafeSentN ? "\n켜진 뒤 알린 글: " + cafeSentN + "건" : "") +
        (cafeErr ? "\n⚠️ " + cafeErr : "");
}

/** /오토3 진단에 붙일 줄 */
function cafeDiag(room) {
    if (!CAFE.on) return "";
    var out = "";
    if (CAFE.rooms.indexOf(room) !== -1) out += "\n카페 새글 " + CAFE.checkMin + "분마다 · 마지막 확인 " + cafeAgo(cafeOkAt);
    if (cafeErr) out += "\n⚠️ 카페: " + cafeErr;
    return out;
}

// ═══════════════ 명령어 ═══════════════

/** 트리거 이름 목록을 보기 좋은 줄로 (개수 제한 포함) */
function listLines(keys) {
    var shown = keys, tail = "";
    if (keys.length > LIST_MAX) {
        shown = keys.slice(0, LIST_MAX);
        tail = "\n… 외 " + (keys.length - LIST_MAX) + "개";
    }
    var lines = [];
    for (var i = 0; i < shown.length; i++) {
        var k = shown[i];
        lines.push(k.charAt(0) === CONTAIN_MARK
            ? (k.substring(1) + "  (말 속에 있어도)")
            : k);
    }
    return lines.join("\n") + tail;
}

/**
 * /리스트
 *  - 보통 방: 그 방이 반응하는 것 전부를 한 목록으로 (고정·등록 구분 없이)
 *  - LIST_SPLIT 에 있는 방: 어느 방 것인지 갈라서
 */
function listText(room) {
    var split = LIST_SPLIT.hasOwnProperty(room) ? LIST_SPLIT[room] : null;
    if (split) {
        // 앞 방에 이미 나온 명령어는 뒤 방에서 빼고 보여준다 (겹치는 게 많아 목록이 길어지므로)
        var parts = [], seen = {}, dropped = false;
        for (var i = 0; i < split.length; i++) {
            var r = split[i];
            var all = triggersOf(tableFor(r));
            var ks = [];
            for (var j = 0; j < all.length; j++) {
                if (seen[all[j]]) { dropped = true; continue; }
                seen[all[j]] = true;
                ks.push(all[j]);
            }
            parts.push("───── " + roomLabel(r) + " (" + (i === 0 ? "" : "+") + ks.length + "개) ─────\n" +
                (ks.length ? listLines(ks) : "(겹치는 것 말고는 없음)"));
        }
        var pn = room === PHOTO_REG.from ? photoNames() : [];
        if (pn.length) parts.push("───── 📷 사진 (" + roomLabels(PHOTO_REG.rooms) + " · " + pn.length + "개) ─────\n" + listLines(pn));
        return "📋 명령어 목록\n" + parts.join("\n\n") +
            (dropped ? "\n\n※ 겹치는 명령어는 뒤쪽 방에서 뺐습니다" : "");
    }

    var keys = triggersOf(tableFor(room));
    var photos = PHOTO_REG.rooms.indexOf(room) !== -1 ? photoNames() : [];
    if (keys.length === 0 && photos.length === 0) {
        return "등록된 자동응답이 없어요.\n(관리자에게 등록을 요청하세요)";
    }
    return "📋 이 방의 자동응답 (" + keys.length + "개)\n─────────────\n" + listLines(keys) +
        (photos.length ? "\n\n📷 사진 (" + photos.length + "개)\n" + listLines(photos) : "");
}

/** 갈래의 명령 뒤쪽을 받아 등록한다 */
function regAdd(kind, rest) {
    var usage = "이렇게 써 주세요\n" +
        PREFIX + kind.cmd + REG_SEP + "명령어" + REG_SEP + "할말";
    var cut = String(rest).indexOf(REG_SEP);
    if (cut === -1) return usage;

    var trigger = rest.substring(0, cut).trim();
    var say = rest.substring(cut + REG_SEP.length).trim();   // 뒤쪽은 밑줄·줄바꿈 그대로 둔다

    if (!trigger || !say) return usage;
    if (trigger.charAt(0) === PREFIX) return "명령어는 " + PREFIX + " 로 시작할 수 없어요.";
    if (trigger.charAt(0) === CONTAIN_MARK) return CONTAIN_MARK + " 로 시작하는 이름은 쓸 수 없어요.";
    // /사진 으로 넣은 이름이어도 받는다 — 글 먼저, 사진을 이어서 보낸다 (2026-12-11 사용자)
    if (isFixed(trigger, kind)) {
        return "「" + trigger + "」 는 고정 명령어예요.\n" +
            "여기서는 덮어쓸 수 없으니 다른 이름을 써 주세요.";
    }

    // 반응하는 방이 겹치는 갈래에 같은 이름이 있으면 어느 쪽이 나갈지 헷갈리므로 막는다
    var owner = kindHaving(trigger, kind);
    if (owner) {
        return "「" + trigger + "」 는 이미 " + PREFIX + owner.cmd + " 으로 등록돼 있어요.\n" +
            "바꾸려면 먼저 " + PREFIX + "삭제" + REG_SEP + trigger + " 하고 다시 등록해 주세요.";
    }
    if (countOf(kind) >= REG_MAX) {
        return "등록이 " + REG_MAX + "개까지예요. 안 쓰는 걸 먼저 지워 주세요.";
    }

    var regs = regsOf(kind);
    regs[trigger] = say;
    if (!saveRegs(kind)) {
        delete regs[trigger];
        return "폰에 저장을 못 했어요 — 등록하지 않았습니다.\n" + (lastRegErr || "");
    }
    return "✅ 등록했어요 (" + roomLabels(kind.rooms) + " / " + countOf(kind) + "개)\n" +
        "─────────────\n" + trigger + "\n  ↓\n" + say;
}

/** "/삭제_" 뒤쪽을 받아 지운다 — 등록분만 지울 수 있다 */
function regDel(room, rest, sender) {
    var trigger = String(rest).trim();
    if (!trigger) return "이렇게 써 주세요\n" + PREFIX + "삭제" + REG_SEP + "명령어";

    // 이 방에서 넣은 갈래만, 그것도 권한이 있는 갈래만 지울 수 있다
    var mine = kindsFrom(room), kind = null;
    for (var i = 0; i < mine.length; i++) {
        if (!canManage(mine[i], sender)) continue;
        if (regsOf(mine[i]).hasOwnProperty(trigger)) { kind = mine[i]; break; }
    }
    if (!kind) {
        if (room === PHOTO_REG.from && photoRegs().hasOwnProperty(trigger)) return photoDel(trigger);
        if (isFixed(trigger)) {
            return "「" + trigger + "」 는 고정 명령어라 여기서는 못 지워요.";
        }
        return "「" + trigger + "」 는 (이 방에서) 등록된 게 없어요.";
    }

    var regs = regsOf(kind);
    var backup = regs[trigger];
    delete regs[trigger];
    if (!saveRegs(kind)) {
        regs[trigger] = backup;
        return "폰에 저장을 못 했어요 — 지우지 않았습니다.\n" + (lastRegErr || "");
    }
    return "🗑️ 지웠어요 (" + PREFIX + kind.cmd + " / " + countOf(kind) + "개 남음)\n" + trigger;
}

/** "10/01 14:32" */
function shortTime(d) {
    function p(n) { return n < 10 ? "0" + n : String(n); }
    return p(d.getMonth() + 1) + "/" + p(d.getDate()) + " " +
        p(d.getHours()) + ":" + p(d.getMinutes());
}

/**
 * 진단 — 평소에는 짧게, 문제가 있을 때만 길어진다.
 * 로더의 /오토3업데이트 가 이 내용을 그대로 덧붙여 보여주므로 짧게 유지할 것.
 */
function diagText(room, sender) {
    var reg = regCountFor(room);
    var out = "🤖 오토봇3 v" + BOT_VER + "\n" +
        "방 [" + room + "] " + (inRooms(room) ? "동작 중 ✅" : "목록에 없음 ❌") + "\n" +
        "트리거 " + triggersOf(tableFor(room)).length + "개" +
        (reg > 0 ? " (등록 " + reg + "개 포함)" : "") + "\n" +
        "데이터 " + DATA_FROM + (lastOkAt ? " · " + shortTime(lastOkAt) : " · 아직 못 받음");

    if (LOG_ROOMS.indexOf(room) !== -1) {
        out += "\n기록 " + (loadLogs()[room] || []).length + "개";
    }
    // 아래는 문제가 있을 때만 — 평소에는 보이지 않는다
    if (!CACHE_FILE) out += "\n⚠️ 폰에 저장할 곳이 없어 서버에서 받은 것만 씁니다";
    if (lastLoadErr) out += "\n⚠️ 데이터: " + lastLoadErr;
    if (lastLogErr) out += "\n⚠️ 기록 저장: " + lastLogErr;
    if (lastRegErr) out += "\n⚠️ 등록 저장: " + lastRegErr;
    if (lastPeopleErr) out += "\n⚠️ 사람 기록: " + lastPeopleErr;
    try { out += sumDiag(room); } catch (e) {}
    try { out += cafeDiag(room); } catch (e) {}
    return out;
}

// ═══════════════ 메시지 처리 ═══════════════

var lastErrorReportAt = 0;

function shouldReportError(text) {
    if (String(text).indexOf(PREFIX) !== 0) return false;   // 일반 대화면 조용히
    var now = new Date().getTime();
    if (now - lastErrorReportAt < 60000) return false;
    lastErrorReportAt = now;
    return true;
}

/** 대화명이 닉네임 양식(임@진(후파))에 맞는지 — 안내할 방이 아니거나 빼 주는 사람이면 true */
function nickRuleOk(room, sender) {
    if (NICK_RULE_ROOMS.indexOf(room) === -1) return true;
    var name = String(sender || "").trim();
    if (!name) return true;
    var flat = name.replace(/\s+/g, "");
    for (var i = 0; i < NICK_RULE_SKIP.length; i++) {
        if (flat.indexOf(String(NICK_RULE_SKIP[i]).replace(/\s+/g, "")) !== -1) return true;
    }
    return NICK_RULE_RE.test(name);
}

var NICK_NAG_COOL_SEC = 60;
var nickNagAt = {};   // { 방|대화명: ms }
function nickNagOk(room, sender) {
    var k = room + "|" + String(sender).trim(), now = new Date().getTime();
    if (nickNagAt[k] && now - nickNagAt[k] < NICK_NAG_COOL_SEC * 1000) return false;
    nickNagAt[k] = now;
    return true;
}

function nickRuleText(sender) {
    return "⚠️ " + String(sender).trim() + "님, 닉네임을 양식에 맞게 바꿔 주세요.\n" +
        "닉네임 양식 : " + NICK_RULE_EXAMPLE + "\n" +
        "· 본명 가운데 글자를 @ 로\n" +
        "· ( ) 안에는 디하클 닉네임";
}

/** 조교방 /삭제내역 — 지운 메시지 모아 보기. 모으는 건 StarLight 판의 카톡 DB 삭제 감지(kwDelListText)다 */
function delListText(arg) {
    if (typeof kwDelListText === "function") return kwDelListText(arg);
    return "🗑️ 지운 메시지는 StarLight 판(카톡 DB 플러그인)에서만 모아요.";
}

/** 봇 앱이 메시지를 받을 때마다 호출 */
function response(room, msg, sender, isGroupChat, replier, who) {
    var text = "";
    try {
        text = String(msg).trim();
        if (!text) return;

        // ⓪ 진단 — 등록 여부와 무관하게 모든 방에서 동작
        if (text === PREFIX + "오토3") {
            replier.reply(diagText(room, sender));
            return;
        }

        // ① 목록에 없는 방은 완전히 무시
        if (!inRooms(room)) return;

        // ①-1 요약 토큰 넣기 — 대화 기록에 남지 않게 기록보다 먼저 본다
        if (text === PREFIX + "오토3토큰" || text.indexOf(PREFIX + "오토3토큰 ") === 0) {
            if (sumIsAdmin(sender)) replier.reply(sumTokenCmd(text.substring((PREFIX + "오토3토큰").length)));
            return;
        }

        // ①-2 누가 말했는지 적어 둔다 (닉변 감지용). hash 가 없으면 조용히 넘어간다.
        try { seePerson(room, sender, who); } catch (e) {}
        // ①-2b 알림 대화명을 카톡 DB 메시지와 짝짓는다 — DB 멤버 목록이 옛 이름인 사람 (StarLight 판만, 2026-12-10)
        try { if (typeof kwNotifSeen === "function") kwNotifSeen(room, text, sender); } catch (e) {}

        // ①-3 닉네임 양식 안내 — 양식에 안 맞으면 말할 때마다 (말은 그대로 아래에서 처리)
        //      한 사람에게 1분에 한 번까지 — 바로 받아치는 다른 봇과 끝없이 주고받지 않게 (2026-12-07)
        try {
            if (!nickRuleOk(room, sender) && nickNagOk(room, sender)) replier.reply(nickRuleText(sender));
        } catch (e) {}

        // ② 대화 기록 (삭제된 메시지 되짚어보기용)
        try { logMessage(room, sender, msg); } catch (e) {}

        // ②-2 매일 대화 요약 — 그날 기록에 더하기만 한다 (올리기·알리기는 시계가 9시·15시에)
        try { sumNote(room, sender, msg, replier); } catch (e) { lastSumErr = String(e); }
        if (CAFE.rooms.indexOf(room) !== -1) cafeReplier[room] = replier;
        if (sumCommand(room, text, sender, replier)) return;

        // ⑤-4 카페 새 글 알림 상태 — 조교방에서만, 누구나 (다른 방에선 아무 말 안 함)
        if (text === PREFIX + "카페" && CAFE_CMD_ROOMS.indexOf(room) !== -1) { replier.reply(cafeStatusText()); return; }

        // ③ 기록 조회 — 지정한 방에서만, 누구나
        if (room === VIEW_ROOM) {
            // /삭제내역 = 오토3·오토3프프에서 지운 메시지 (2026-12-04 사용자)
            if (text === PREFIX + "삭제내역" || text.indexOf(PREFIX + "삭제내역 ") === 0) {
                replier.reply(delListText(text.substring((PREFIX + "삭제내역").length).trim()));
                return;
            }
            for (var li = 0; li < LOG_CMDS.length; li++) {
                var cmd = PREFIX + LOG_CMDS[li][0];
                if (text === cmd) {
                    replier.reply(logText(LOG_CMDS[li][1], ""));
                    return;
                }
                if (text.indexOf(cmd + " ") === 0) {
                    replier.reply(logText(LOG_CMDS[li][1], text.substring(cmd.length + 1)));
                    return;
                }
            }
        }

        // ④ 데이터 준비 — 여기서 네트워크를 기다리지 않는다.
        //    캐시가 있으면 즉시 쓰고, 갱신은 백그라운드에서 한다.
        if (DATA === null) {
            loadCacheOnly();
            if (DATA === null) { runAsync(function () { return loadData(); }); return; }
        } else {
            refreshIfStale();
        }

        // ⑤-0 닉변 감지 — 이 방에서 대화명을 바꾼 사람 (누구나)
        if (text === PREFIX + "닉변감지") {
            replier.reply(nickViewLabel(room, nickWatchText(nickViewRoom(room))));
            return;
        }

        // ⑤ /리스트
        if (text === PREFIX + "리스트") {
            replier.reply(listText(room));
            return;
        }

        // ⑤-1 사진 응답 넣고 빼기 — 조교방에서만, 누구나 (/사진 이름 · /사진삭제 이름 · /사진)
        if (photoCommand(room, text, sender, replier)) return;

        // ⑤-2 방에서 직접 넣고 빼기 — 정해진 방에서만, 누구나
        //     "/삭제_" 로 받으므로 위에서 처리한 /삭제내역 과 겹치지 않는다
        var myKinds = kindsFrom(room);
        if (myKinds.length > 0) {
            for (var kk = 0; kk < myKinds.length; kk++) {
                var kind = myKinds[kk];
                var addCmd = PREFIX + kind.cmd + REG_SEP;
                if (text !== PREFIX + kind.cmd && text.indexOf(addCmd) !== 0) continue;
                if (!canManage(kind, sender)) return;   // 권한 없으면 조용히 넘어간다
                replier.reply(regAdd(kind, text === PREFIX + kind.cmd
                    ? "" : text.substring(addCmd.length)));
                return;
            }

            var delCmd = PREFIX + "삭제" + REG_SEP;
            if (text === PREFIX + "삭제" || text.indexOf(delCmd) === 0) {
                // 이 방에서 하나라도 다룰 수 있어야 /삭제 를 받아준다
                var can = null;
                for (var dk = 0; dk < myKinds.length; dk++) {
                    if (canManage(myKinds[dk], sender)) { can = myKinds[dk]; break; }
                }
                if (!can) return;                      // 권한 없으면 조용히 넘어간다
                replier.reply(regDel(room,
                    text === PREFIX + "삭제" ? "" : text.substring(delCmd.length), sender));
                return;
            }
        }

        // ⑤-2 점메추·저메추 (2026-12-09)
        var menu = menuText(text);
        if (menu !== null) { replier.reply(menu); return; }

        // ⑤-3 코드에 넣은 고정 사진 응답 (지금은 없음)
        if (handleFixedMedia(text, replier, room)) return;
        // 조교방에서 /사진 으로 넣은 사진 응답 (오토3·오토3프프)
        if (handlePhotoReg(text, replier, room)) return;

        // ⑥ 등록된 트리거 — 메시지 전체가 정확히 일치할 때
        var table = tableFor(room);
        if (table.hasOwnProperty(text)) {
            sendReply(replier, table[text]);
            return;
        }

        // ⑦ 포함 트리거 — 그 낱말이 대화에 섞여 있기만 해도 응답 (방마다 쿨다운)
        var ckey = findContain(table, text);
        if (ckey) {
            var value = table[ckey];
            if (containReady(room, replyKey(value))) sendReply(replier, value);
        }

    } catch (e) {
        lastLoadErr = String(e);
        // 일반 대화 중에는 조용히 넘어간다 (명령어일 때만, 1분에 한 번까지 알림)
        try {
            if (shouldReportError(text)) replier.reply("⚠️ 오토봇3 오류: " + e);
        } catch (e2) {}
    }
}

// 시계 켜기 — 요약(9시·15시 올리기·알리기)과 카페 새 글 확인, 매시 정각 호출이 같이 쓴다
if (SUMMARY_ROOMS.length > 0 || CAFE.on) {
    try {
        sumClock = startClock(function () {
            var now = new Date().getTime();
            try { if (SUMMARY_ROOMS.length > 0) sumTick(now); } catch (e) { lastSumErr = "시계: " + e; }
            try { cafeTick(now); } catch (e) { cafeErr = "시계: " + e; }
            // 매시 정각 호출 (StarLight 판만 — 카톡 DB 멤버 목록이 있어야 해서 make_neon_auto.py 가 kwHourTick 을 넣는다)
            try { if (typeof kwHourTick === "function") kwHourTick(now); } catch (e) {}
            // 닉네임·프로필을 규정대로 바꾼 사람에게 감사 인사 — 1분마다 멤버 목록 확인 (StarLight 판만, kwFixTick 이 스스로 간격을 지킨다)
            try { if (typeof kwFixTick === "function") kwFixTick(now); } catch (e) {}
        }, SUMMARY_TICK_SEC * 1000);
    } catch (e) { lastSumErr = "시계: " + e; }
}

// /감지 켜고 끄기를 할 수 있는 사람 — 오토봇엔 관리자 목록이 따로 없어서 여기서 정한다 (대화명에 들어 있으면)
var KW_ADMIN_PARTS = ["후파", "임병진", "[조교]"];
function isAdmin(sender) {
    for (var i = 0; i < KW_ADMIN_PARTS.length; i++) {
        if (String(sender).indexOf(KW_ADMIN_PARTS[i]) !== -1) return true;
    }
    return false;
}
// ═══════════════ 입퇴장·닉변·삭제 감지 (StarLight + KakaoDB 플러그인, 2026-11-16) ═══════════════
// 이 조각은 make_neon.py 가 StarLight 판 본체(bot/starlight/○○봇.js) 안에 넣는다. 메신저봇R 판에는 없다
// (메신저봇R 는 카톡 알림만 받아서 입퇴장·삭제를 알 수 없다).
//
// KakaoDB 플러그인(github.com/mooner1022/starlight-kakaodb)이 카톡 DB 를 읽어 주는 이벤트를 로더가 넘겨 준다:
//   onKakaoMemberJoined → kwJoined, onKakaoMemberLeft → kwLeft, onKakaoMessage → kwMessage, onKakaoMessageDeleted → kwDeleted
// 사람은 카톡 회원 ID(문자열 — 숫자로 바꾸면 자릿수가 깨진다)로 구분한다. StarLight 알림의 sender.id 와 달리 정확하다.
//
//  - 입장: 처음 보는 사람 → "OO님 어서오세요"
//          전에 있던 사람 → "OO님 돌아오신걸 환영해요", 예전에 다른 이름을 썼으면 "OO님(구 XX·YY님) 돌아오신걸 환영해요"
//          (예전 이름은 최근 것부터 3개까지 — 예전 이름 그대로 돌아와도 그 전에 바꾼 적이 있으면 보여준다)
//  - 퇴장: "OO님이 나가셨어요" / 내보내졌으면 "OO님이 내보내졌어요"
//  - 닉변: 말할 때 대화명이 바뀌어 있으면 "🔄 대화명 변경: 처음 → … → 지금" (쓴 이름 누적). /닉변감지 는 이 기록으로 보여준다
//          오픈채팅에서는 오픈채팅 프로필 이름(kind "open_member")만 본다 — 친구 이름이 섞여 오면 가짜 닉변이 된다
//  - 삭제: "🗑️ OO님이 메시지를 지웠어요" + 지운 내용
//  - 기록은 data 폴더의 ○○_kakao.json (방마다 사람 ID → 처음 이름·지금 이름·바뀐 이름들)
//  - 처음 쓰는 방은 첫 이벤트 때 카톡 DB 의 멤버 목록으로 지금 있는 사람을 미리 적어 둔다
//    (그래야 원래 있던 사람이 나갔다 오면 "돌아오신걸" 로 맞이한다)
//  - 관리자(후파)가 /감지 입장 끄기 처럼 하나씩 끄고 켠다. /감지 로 상태를 본다

var KW_FILE = "auto3_kakao.json";   // make_neon.py 가 봇마다 넣는다 (예: luna_kakao.json)
var KW_KINDS = { "입장": "join", "퇴장": "leave", "닉변": "nick", "삭제": "del" };
var KW_HIST_MAX = 10;
var KW_DEL_MAX = 200;      // 지운 내용은 이만큼만 보여준다
var kwStore = null;
var kwLastEventAt = 0;
var kwLastErr = "";
var kwCounts = {};          // 받은 DB 이벤트 수 (종류별, 다시 컴파일하면 0)

function kwSaw(kind) {
    kwLastEventAt = new Date().getTime();
    kwCounts[kind] = (kwCounts[kind] || 0) + 1;
}

function kwLoad() {
    if (kwStore) return kwStore;
    var raw = fileRead(KW_FILE);
    try { kwStore = raw ? JSON.parse(raw) : null; } catch (e) { kwStore = null; }
    if (!kwStore || typeof kwStore !== "object") kwStore = {};
    if (!kwStore.rooms) kwStore.rooms = {};
    if (!kwStore.off) kwStore.off = {};
    // v2 (2026-11-16): 오픈채팅에서 친구 이름이 섞여 생긴 가짜 닉변 기록을 한 번 지운다.
    // 지금 이름을 확실히 모르므로 다음에 말할 때 보이는 이름으로 조용히 맞춘다(quiet — 알림·기록 없이)
    if (kwStore.v !== 2) {
        for (var r in kwStore.rooms) {
            if (!kwStore.rooms.hasOwnProperty(r)) continue;
            var us = kwStore.rooms[r].users || {};
            for (var id in us) {
                if (!us.hasOwnProperty(id)) continue;
                delete us[id].hist;
                us[id].last = us[id].name;
                us[id].quiet = true;
            }
        }
        kwStore.v = 2;
        try { kwSave(); } catch (e) {}
    }
    return kwStore;
}

/** 오픈채팅방이면 오픈채팅 프로필 이름만 믿는다 — 카톡 DB 플러그인이 오픈 프로필을 못 찾으면 친구 이름을 대신 줘서
 *  같은 사람이 "[조교]후파 → 횡횡 → [조교]후파" 처럼 말할 때마다 바뀌어 보였다 (2026-11-16 겪음) */
function kwNameOk(kroom, user) {
    var open = false;
    try { open = !!kroom.isOpenChat; } catch (e) { open = false; }
    if (!open || !user) return true;
    var kind = "";
    try { kind = kwStr(user.kind); } catch (e) { kind = ""; }
    return !kind || kind === "open_member";
}

/** 이 봇이 맡은 방인지 — 오토봇은 EXTRA_ROOMS 까지 보는 inRooms() 가 있다 */
function kwInRoom(name) {
    if (typeof inRooms === "function") return !!inRooms(name);
    return ROOMS.indexOf(name) !== -1;
}

function kwSave() { fileWrite(KW_FILE, JSON.stringify(kwStore)); }

function kwRoomData(room) {
    var s = kwLoad();
    if (!s.rooms[room]) s.rooms[room] = { seeded: false, users: {} };
    return s.rooms[room];
}

function kwOn(room, kind) {
    var off = kwLoad().off[room];
    return !(off && off[kind]);
}

function kwStr(v) {
    if (v === null || v === undefined) return "";
    return String(v);
}

// 자바 리스트 → 배열 (Array.from 이 안 되면 번호로)
function kwList(list) {
    var out = [];
    if (!list) return out;
    try {
        if (typeof list.size === "function" && typeof list.get === "function") {
            var n = list.size();
            for (var i = 0; i < n; i++) out.push(list.get(i));
            return out;
        }
    } catch (e) { out = []; }
    try { out = Array.from(list); } catch (e2) { out = []; }
    if (!out.length && list.length > 0) {
        for (var j = 0; j < list.length; j++) out.push(list[j]);
    }
    return out;
}

/** KakaoDB 방 → 이 봇의 방 이름 (ROOMS 에 없으면 null). 폰에서 방 이름을 바꿔 둔 경우(customName)도 본다 */
function kwRoomName(kroom) {
    if (!kroom) return null;
    var names = [];
    try { names.push(kwStr(kroom.customName)); } catch (e) {}
    try { names.push(kwStr(kroom.name)); } catch (e) {}
    for (var i = 0; i < names.length; i++) {
        if (names[i] && kwInRoom(names[i])) { kwRooms[names[i]] = kroom; return names[i]; }
    }
    return null;
}

// 방 이름 → 마지막으로 이벤트가 온 KakaoDB 방 (명령에서 멤버 목록을 읽을 때 쓴다)
var kwRooms = {};

function kwSend(kroom, room, text) {
    kwNoteSent(text);
    var ok = false;
    try { ok = !!kroom.send(String(text)); } catch (e) { ok = false; }
    if (!ok) {
        try { ok = !!(PLAT.send && PLAT.send(room, String(text))); } catch (e2) { ok = false; }
    }
    return ok;
}

/** 처음 쓰는 방: 지금 멤버를 미리 적어 둔다 (방금 들어온 사람 skipIds 는 빼고) */
function kwSeed(kroom, room, skipIds) {
    var rd = kwRoomData(room);
    if (rd.seeded) return;
    rd.seeded = true;
    var now = new Date().getTime();
    try {
        var members = kwList(kroom.getMembers());
        for (var i = 0; i < members.length; i++) {
            var m = members[i];
            var id = kwStr(m.id), name = kwStr(m.name);
            if (!id || !name || m.isMe || (skipIds && skipIds[id]) || rd.users[id] || !kwNameOk(kroom, m)) continue;
            rd.users[id] = { name: name, last: name, at: now, seed: true };
        }
    } catch (e) { kwLastErr = "멤버 목록: " + e; }
}

function kwAddHist(rec, name) {
    if (!rec.hist || !rec.hist.length) rec.hist = [rec.name];
    if (rec.hist[rec.hist.length - 1] !== name) { nickAddChg(rec, rec.hist[rec.hist.length - 1], name); rec.hist.push(name); }
    while (rec.hist.length > KW_HIST_MAX) rec.hist.splice(1, 1);
}

/** 이 사람의 지금 대화명을 적는다. 바뀌었으면 예전 이름을 돌려준다 (안 바뀌었으면 null) */
function kwSeeName(rd, id, name, now) {
    var rec = rd.users[id];
    if (!rec) { rd.users[id] = { name: name, last: name, at: now }; return null; }
    if (rec.quiet) {   // 정리한 기록 — 처음 보는 이름을 지금 이름으로 조용히 맞춘다
        delete rec.quiet;
        if (rec.last !== name) { rec.name = name; rec.last = name; rec.at = now; }
        return null;
    }
    if (rec.last === name) return null;
    var old = rec.last;
    kwAddHist(rec, name);
    rec.last = name;
    rec.at = now;
    return old;
}

/** 지금 이름(cur)이 아닌 예전 이름들 — 최근 것부터, 겹치지 않게 최대 3개.
 *  예전 이름 그대로 돌아온 사람도 그 전에 다른 이름을 쓴 적이 있으면 알려 준다 */
function kwOldNames(rec, cur) {
    var src = rec.hist && rec.hist.length ? rec.hist : [rec.name, rec.last];
    var out = [];
    for (var i = src.length - 1; i >= 0 && out.length < 3; i--) {
        var n = kwStr(src[i]);
        if (!n || n === "?" || n === cur || out.indexOf(n) !== -1) continue;
        out.push(n);
    }
    return out;
}

function kwJoined(event) {
    kwSaw("입장");
    var room = kwRoomName(event.room);
    if (!room) return;
    var members = kwList(event.members);
    var skip = {};
    for (var i = 0; i < members.length; i++) skip[kwStr(members[i].id)] = true;
    kwSeed(event.room, room, skip);
    var rd = kwRoomData(room), now = new Date().getTime(), lines = [];
    for (var j = 0; j < members.length; j++) {
        var m = members[j];
        var id = kwStr(m.id), name = kwStr(m.name);
        if (!id || m.isMe) continue;
        if (!name) name = "새 멤버";
        var rec = rd.users[id];
        if (!rec) {
            rd.users[id] = { name: name, last: name, at: now, joins: 1 };
            lines.push(name + "님 어서오세요");
        } else {
            // 입장 피드의 이름은 카톡이 적은 그대로라 믿을 수 있다 — 정리 표시(quiet)가 있어도 바뀐 이름을 기록한다.
            // (2026-11-19: 정리 표시가 남은 사람이 이름을 바꿔 돌아오면 "구 …" 도 닉변 기록도 없이 조용히 덮어썼다)
            if (rec.quiet) delete rec.quiet;
            if (rec.last && rec.last !== name) kwAddHist(rec, name);
            var olds = kwOldNames(rec, name);
            rec.last = name;
            rec.at = now;
            rec.left = false;
            rec.joins = (rec.joins || 1) + 1;
            lines.push(olds.length ? name + "님(구 " + olds.join("·") + "님) 돌아오신걸 환영해요" : name + "님 돌아오신걸 환영해요");
        }
    }
    kwSave();
    if (lines.length && kwOn(room, "join")) kwSend(event.room, room, lines.join("\n"));
    // 봇마다 덧붙인 입장 처리 (오토봇: 오픈프로필로 들어온 사람에게 안내)
    if (typeof kwAfterJoin === "function") {
        var joined = [];
        for (var q = 0; q < members.length; q++) if (members[q] && !members[q].isMe && kwStr(members[q].id)) joined.push(members[q]);
        try { if (joined.length) kwAfterJoin(event, room, joined); } catch (e) { kwLastErr = "입장 뒤 처리: " + e; }
    }
}

function kwLeft(event) {
    kwSaw("퇴장");
    var room = kwRoomName(event.room);
    if (!room) return;
    var m = event.member;
    if (!m || m.isMe) return;
    var id = kwStr(m.id), name = kwStr(m.name);
    kwSeed(event.room, room, null);
    var rd = kwRoomData(room), now = new Date().getTime();
    if (id) {
        // 퇴장 피드의 이름도 믿을 수 있다 — 정리 표시가 있어도 바뀐 이름을 닉변 기록에 남긴다
        if (name && rd.users[id]) delete rd.users[id].quiet;
        if (name) kwSeeName(rd, id, name, now);
        else if (!rd.users[id]) rd.users[id] = { name: "?", last: "?", at: now };
        rd.users[id].left = true;
        rd.users[id].leftAt = now;
        if (!name) name = rd.users[id].last;
    }
    kwSave();
    if (name && kwOn(room, "leave")) {
        kwSend(event.room, room, event.isKicked ? name + "님이 내보내졌어요" : name + "님이 나가셨어요");
    }
}

function kwMessage(event) {
    kwSaw("메시지");
    var room = kwRoomName(event.room);
    if (!room) return;
    var msg = event.message;
    if (!msg || msg.isMine) return;
    var s = msg.sender;
    var id = kwStr(msg.senderId || (s && s.id)), name = kwStr(s && s.name);
    if (!id || !name || (s && s.isMe)) return;
    if (!kwNameOk(event.room, s)) return;      // 오픈채팅인데 친구 이름이 온 것 — 대화명으로 치지 않는다
    kwDbSeen(room, id, name, kwStr(msg.text));
    name = kwEffName(room, id, name);
    var rd = kwRoomData(room);
    if (!rd.seeded) kwSeed(event.room, room, null);
    var wasQuiet = rd.users[id] && rd.users[id].quiet;
    var old = kwSeeName(rd, id, name, new Date().getTime());
    var rec = rd.users[id];
    if (rec.left) rec.left = false;
    if (old !== null || wasQuiet || !rec.seenMsg) { rec.seenMsg = true; kwSave(); }
    // 바로 앞 이름만이 아니라 지금까지 쓴 이름을 다 보여준다 (처음 → … → 지금, 최대 10개)
    if (old !== null && kwOn(room, "nick")) {
        var chain = rec.hist && rec.hist.length >= 2 ? rec.hist.join(" → ") : old + " → " + name;
        kwSend(event.room, room, "🔄 대화명 변경: " + chain);
    }
    kwOpenNag(event.room, room, s, id, name, kwStr(msg.text));
    kwFixSee(event.room, room, s, id, name);     // 규정대로 바꿨으면 감사 인사 (2026-12-08)
}

var KW_TYPE_LABEL = { PHOTO: "사진", MULTIPHOTO: "사진 여러 장", VIDEO: "동영상", AUDIO: "음성", FILE: "파일",
    EMOTICON: "이모티콘", STICKER: "이모티콘", ANIMATED_EMOTICON: "이모티콘", LINK: "링크", CONTACT: "연락처",
    LOCATION: "위치", SEARCH: "샵검색" };

function kwDeleted(event) {
    kwSaw("삭제");
    var room = kwRoomName(event.room);
    if (!room || !kwOn(room, "del")) return;
    var msg = event.message;
    if (!msg || msg.isMine) return;           // 지운 메시지가 DB 에 남아 있지 않으면 누가 무엇을 지웠는지 모른다
    var name = kwStr(msg.sender && msg.sender.name) || "누군가";
    var type = kwStr(msg.type), text = kwStr(msg.text);
    var body;
    if (text && (type === "TEXT" || type === "REPLY" || type === "UNKNOWN" || type === "")) {
        body = text.length > KW_DEL_MAX ? text.substring(0, KW_DEL_MAX) + "…" : text;
    } else {
        body = "(" + (KW_TYPE_LABEL[type] || "메시지") + ")";
    }
    kwDelDeliver(room, "🗑️ " + name + "님이 메시지를 지웠어요\n" + body, name, body);
}

function kwNickTextOld(room) {   // 오토봇3 은 아래 날짜별 kwNickText 를 쓴다
    var rd = kwLoad().rooms[room];
    if (!rd) return null;
    var rows = [];
    for (var id in rd.users) {
        if (!rd.users.hasOwnProperty(id)) continue;
        var r = rd.users[id];
        if (r.hist && r.hist.length >= 2) rows.push({ at: Number(r.at || 0), text: "• " + r.hist.join(" → ") });
    }
    if (!rows.length) return "🕵️ 닉변 감지\n아직 대화명을 바꾼 사람이 없어요.";
    rows.sort(function (a, b) { return b.at - a.at; });
    var lines = [];
    for (var i = 0; i < rows.length && i < 30; i++) lines.push(rows[i].text);
    return "🕵️ 닉변 감지 (" + rows.length + "명)\n" + lines.join("\n") + (rows.length > 30 ? "\n… 외 " + (rows.length - 30) + "명" : "");
}

function kwStatusText(room) {
    var connected = "모름";
    try { if (typeof KakaoDB !== "undefined") connected = KakaoDB.isConnected ? "연결됨 ✅" : "끊김 ❌"; else connected = "플러그인 없음 ❌"; } catch (e) {}
    var rd = kwLoad().rooms[room], n = 0;
    if (rd) for (var k in rd.users) if (rd.users.hasOwnProperty(k)) n++;
    var parts = [];
    for (var ko in KW_KINDS) if (KW_KINDS.hasOwnProperty(ko)) parts.push(ko + " " + (kwOn(room, KW_KINDS[ko]) ? "켜짐" : "꺼짐"));
    var ago = kwLastEventAt ? Math.round((new Date().getTime() - kwLastEventAt) / 1000) + "초 전" : "아직 없음";
    var cnt = [];
    for (var c in kwCounts) if (kwCounts.hasOwnProperty(c)) cnt.push(c + " " + kwCounts[c]);
    var lines = ["👀 감지 상태", "카톡 DB: " + connected, parts.join(" · "), "기억하는 사람: " + n + "명",
        "마지막 DB 이벤트: " + ago + (cnt.length ? " (" + cnt.join(" · ") + ")" : "")];
    if (!kwLastEventAt) {
        lines.push("", "DB 이벤트가 하나도 안 왔어요. 확인할 것:",
            "① /루나로더 의 로더가 sl-1116-3 인지 (아니면 로더를 다시 붙여넣기)",
            "② 프로젝트 받을 이벤트에 kakaodb.member.join · leave · message.create · delete",
            "③ 방에서 아무 말이나 하고 몇 초 뒤 /감지 다시");
    }
    if (typeof kwStatusExtra === "function") {
        try { var ex = kwStatusExtra(room); if (ex) lines.push(ex); } catch (e) {}
    }
    if (kwLastErr) lines.push("최근 문제: " + kwLastErr);
    return lines.join("\n");
}

/** 방 명령 — 처리했으면 true. /감지, /감지 입장 끄기, /닉변감지(카톡 DB 기록이 있을 때) */
function kwCommand(room, msg, sender, replier) {
    if (!kwInRoom(room)) return false;
    var t = kwStr(msg).trim();
    if (t === "/감지") { replier.reply(kwStatusText(room)); return true; }
    if (t === KW_CALL_CMD && room === KW_CALL_FROM) { replier.reply(kwCallNow()); return true; }
    if (t === KW_RESYNC_CMD && room === KW_CALL_FROM) { replier.reply(kwResyncNow()); return true; }
    // 봇마다 덧붙인 명령 (오토봇의 /내프로필·/프로필사진 등)
    if (typeof kwExtraCommand === "function" && kwExtraCommand(room, t, sender, replier)) return true;
    var m = /^\/감지\s+(\S+)\s+(켜기|끄기)$/.exec(t);
    if (m && (m[1] === "전부" || KW_KINDS.hasOwnProperty(m[1]))) {
        if (!isAdmin(sender)) return true;
        var s = kwLoad();
        if (!s.off[room]) s.off[room] = {};
        var kinds = [];
        if (m[1] === "전부") { for (var kk in KW_KINDS) if (KW_KINDS.hasOwnProperty(kk)) kinds.push(KW_KINDS[kk]); }
        else kinds.push(KW_KINDS[m[1]]);
        for (var i = 0; i < kinds.length; i++) s.off[room][kinds[i]] = m[2] === "끄기";
        kwSave();
        replier.reply("👀 " + m[1] + " 감지를 " + (m[2] === "끄기" ? "껐어요" : "켰어요") + "\n" + kwStatusText(room));
        return true;
    }
    if (t === "/닉변감지") {
        var txt = nickViewLabel(room, kwNickText(nickViewRoom(room)));
        if (txt) { replier.reply(txt); return true; }
    }
    return false;
}

// ═══════════════ 오픈프로필 입장 안내 (오토봇만, 2026-11-16) ═══════════════
// make_neon_auto.py 가 kakaodb_watch.js 다음에 넣는다. 들어온 사람이 오픈프로필이면
// 안내 글과 폰에 저장된 안내 사진을 그 방에 보낸다 (오토봇 방 전부 — 사용자 요청).
//
//  - 프로필 종류는 카톡 DB 오픈채팅 멤버의 profile_type. 뜻은 공식 문서가 없고, 알려진 값은
//    1 = 카카오톡 기본 프로필, 2 = 닉네임 프로필, 16 = 오픈프로필 → 오픈프로필(KW_OPEN_PROFILE)일 때만 안내한다
//    (2026-11-21 사용자: 닉네임 프로필(2)은 괜찮다 — 예전엔 1 이 아니면 다 안내했다).
//    들어온 순간 16 이 아니면(모름 포함) 3·10·30·60초 뒤 멤버 목록에서 다시 보고 그사이 16 이 되면 그때 안내한다
//    (2026-12-01, 사용자: 멱살반2 에서 [조교] 후파가 /내프로필 로는 16 인데 들어올 때 안내가 없었다 — 들어온 직후엔 DB 에 프로필이 아직 없거나 다른 값일 수 있다).
//    끝내 16 이 아니면 아무 말도 안 한다. 방마다 마지막 입장의 판단(읽은 값들)을 /감지 에 "마지막 입장" 으로 보여준다. /내프로필 로 지금 값을 본다
//  - 사진은 카톡 DB 플러그인 방(입장 이벤트의 room)의 sendMedia(폰 경로) — 카톡 공유 화면을 거쳐 보낸다("다른 앱 위에 표시" 필요).
//    그게 안 되면(없음·오류·실패 결과) 그 방에서 받은 마지막 메시지의 replier.sendMedia(StarLight 메시지 방 — 확장업데이트 사진과 같은 길)로
//    한 번 더 보낸다 (2026-12-01, 사용자: 멱살반2 에서 사진이 안 갔다). 결과는 방마다 남겨 /감지 에 보인다.
//    경로는 /프로필사진 경로 (관리자)로 바꾸고, /프로필사진 시험 (관리자)으로 그 방에 바로 보내 본다. 사진을 못 보내도 안내 글은 간다
//  - /감지 프로필 끄기·켜기 (관리자)로 방마다 끈다

KW_KINDS["프로필"] = "profile";
var KW_OPEN_PROFILE = [16];
var KW_PROFILE_TEXT = "님, 오픈프로필로 들어오셨어요. 사진을 참고 하셔서 카카오톡 기본 프로필로 바꿔 주세요 🙏";
var KW_PHOTO_DEFAULT = "/sdcard/Download/오픈프로필안내.jpg";
var kwPhotoLast = {};      // { 방: "12/1 오후 3:24 보냄 ✅" } 그 방의 마지막 사진 보내기 결과 (/감지 에 보인다)
var kwMediaReplier = {};   // { 방: 그 방에서 받은 마지막 메시지의 replier } — 플러그인 쪽으로 못 보내면 이걸로 한 번 더

function kwPhotoPath() {
    var p = kwLoad().profilePhoto;
    return p ? String(p) : KW_PHOTO_DEFAULT;
}

/** 카톡 DB 사용자 → 프로필 종류 숫자 (모르면 null) */
function kwProfileType(user) {
    if (!user) return null;
    try {
        var j = JSON.parse(String(user.toJson()));
        if (j && j.profileType !== undefined && j.profileType !== null) return Number(j.profileType);
    } catch (e) {}
    try { if (user.profileType !== undefined && user.profileType !== null) return Number(user.profileType); } catch (e2) {}
    return null;
}

function kwProfileName(t) {
    if (t === null) return "모름";
    if (t === 1) return "카카오톡 기본 프로필";
    if (t === 2) return "닉네임 프로필";
    if (t === 16) return "오픈프로필";
    return "알 수 없는 종류";
}

function kwNeedsMainProfile(t) {
    return t !== null && !isNaN(t) && KW_OPEN_PROFILE.indexOf(t) !== -1;
}

/** 방의 카톡 DB 멤버 목록에서 이 사람(id) 찾기 */
function kwFindMember(kroom, id, name) {
    var members = [];
    try { members = kwList(kroom.getMembers()); } catch (e) { return null; }
    for (var i = 0; i < members.length; i++) {
        var m = members[i];
        if (id && kwStr(m.id) === id) return m;
        if (!id && name && kwStr(m.name) === name && kwNameOk(kroom, m)) return m;
    }
    return null;
}

/** 한국 시간 "12/1 오후 3:24" */
function kwPhotoTime() {
    var d = new Date(new Date().getTime() + 9 * 3600000);
    var h = d.getUTCHours(), mi = d.getUTCMinutes();
    return (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + " " + (h < 12 ? "오전 " : "오후 ") + (h % 12 === 0 ? 12 : h % 12) + ":" + (mi < 10 ? "0" : "") + mi;
}

function kwPhotoNote(room, text) { kwPhotoLast[room] = kwPhotoTime() + " " + text; }

/** sendMedia 결과 → 실패 이유 ("" 이면 보냄) */
function kwMediaErr(r) {
    if (!r) return "";
    var err = r.error ? String(r.error) : "";
    var sent = Number(r.sent) || 0;
    if (err && !(sent > 0)) return err;
    if (Number(r.failed) > 0 && !(sent > 0)) return "보내기 실패";
    return "";
}

/** 보내 보고 done(실패 이유 — "" 이면 보냄) */
function kwTryMedia(send, path, done) {
    var p;
    try { p = send(path); } catch (e) { done(String(e)); return; }
    if (p && typeof p.then === "function") {
        p.then(function (r) { done(kwMediaErr(r)); }, function (e) { done(String(e) || "오류"); });
    } else {
        done(p === false ? "보내기 실패" : "");
    }
}

/** 안내 사진 보내기 — 플러그인 방이 안 되면 메시지 방으로 한 번 더. onDone(보냈나, 설명) */
function kwSendPhoto(kroom, room, onDone) {
    var path = kwPhotoPath();
    kwPhotoNote(room, "보내는 중");
    function finish(ok, text) {
        kwPhotoNote(room, text);
        if (onDone) { try { onDone(ok, text); } catch (e) {} }
    }
    function second(why) {
        var rp = kwMediaReplier[room];
        if (!rp || typeof rp.sendMedia !== "function") {
            finish(false, "실패 — " + why + " (대신 보낼 메시지 방이 없어요: 봇이 켜진 뒤 이 방에서 말이 한 번은 오가야 해요)");
            return;
        }
        kwTryMedia(function (p) { return rp.sendMedia(p); }, path, function (err2) {
            if (err2) finish(false, "실패 — 플러그인 방: " + why + " / 메시지 방: " + err2);
            else finish(true, "보냄 ✅ (메시지 방으로 — 플러그인 방: " + why + ")");
        });
    }
    if (!kroom || typeof kroom.sendMedia !== "function") { second("사진 보내기가 없음"); return; }
    kwTryMedia(function (p) { return kroom.sendMedia(p); }, path, function (err) {
        if (err) second(err);
        else finish(true, "보냄 ✅");
    });
}

var KW_PROFILE_RECHECK = [3, 10, 30, 60];   // 들어온 순간 16 이 아니면 이 초에 다시 본다
var kwJoinLog = {};                         // { 방: "12/1 오후 3:24 이름 — 판단" } (/감지 의 "마지막 입장")

function kwJoinNote(room, name, text) { kwJoinLog[room] = kwPhotoTime() + " " + name + " — " + text; }

function kwTypeText(t) { return t === null ? "모름" : String(t); }

function kwProfileNotice(kroom, room, member) {
    var id = kwStr(member.id), name = kwStr(member.name) || "새 멤버";
    if (kwProfileSkip(name)) { kwJoinNote(room, name, "제외된 이름 → 안내 안 함"); return; }
    var t = kwProfileType(member);
    var seen = ["들어올 때 " + kwTypeText(t)];
    function notify(who) {
        if (kwProfileSkip(who)) { kwJoinNote(room, who, seen.join(" · ") + " → 제외된 이름이라 안내 안 함"); return; }
        kwJoinNote(room, who, seen.join(" · ") + " → 안내함");
        kwSend(kroom, room, who + KW_PROFILE_TEXT);
        kwSendPhoto(kroom, room);
    }
    if (kwNeedsMainProfile(t)) { notify(name); return; }
    var later = PLAT.setTimeout || (typeof setTimeout === "function" ? setTimeout : null);
    if (!later) { kwJoinNote(room, name, seen.join(" · ") + " → 안내 안 함 (다시 볼 타이머가 없어요)"); return; }
    kwJoinNote(room, name, seen.join(" · ") + " → 다시 보는 중");
    var step = 0;
    function again() {
        var m2 = null, t2 = null;
        try {
            m2 = kwFindMember(kroom, id, null) || kwFindMember(kroom, null, name);
            t2 = kwProfileType(m2);
        } catch (e) { kwLastErr = "프로필 다시 보기: " + e; }
        seen.push(KW_PROFILE_RECHECK[step] + "초 " + (m2 ? kwTypeText(t2) : "목록에 없음"));
        if (kwNeedsMainProfile(t2)) { notify(kwStr(m2 && m2.name) || name); return; }
        step++;
        if (step < KW_PROFILE_RECHECK.length) {
            kwJoinNote(room, name, seen.join(" · ") + " → 다시 보는 중");
            later(again, (KW_PROFILE_RECHECK[step] - KW_PROFILE_RECHECK[step - 1]) * 1000);
            return;
        }
        kwJoinNote(room, name, seen.join(" · ") + " → 안내 안 함 (오픈프로필 16 이 아니었어요)");
    }
    later(again, KW_PROFILE_RECHECK[0] * 1000);
}

function kwAfterJoin(event, room, members) {
    if (!kwOn(room, "profile")) return;
    for (var i = 0; i < members.length; i++) kwProfileNotice(event.room, room, members[i]);
}

function kwExtraCommand(room, t, sender, replier) {
    if (replier && typeof replier.sendMedia === "function") kwMediaReplier[room] = replier;   // 사진을 대신 보낼 메시지 방
    if (t === "/프로필사진 시험") {
        if (!isAdmin(sender)) return true;
        replier.reply("🖼️ 이 방에 안내 사진을 보내 볼게요: " + kwPhotoPath());
        kwSendPhoto(kwRooms[room] || null, room, function (ok, text) {
            try { replier.reply((ok ? "✅ " : "⚠️ ") + "안내 사진 " + text); } catch (e) {}
        });
        return true;
    }
    if (t === "/내프로필") {
        var kroom = kwRooms[room];
        if (!kroom) { replier.reply("아직 이 방의 카톡 DB 정보를 못 받았어요. 방에서 몇 마디 오간 뒤 다시 쳐 주세요."); return true; }
        var m = kwFindMember(kroom, null, String(sender));
        if (!m) { replier.reply("카톡 DB 멤버 목록에서 '" + sender + "' 님을 못 찾았어요."); return true; }
        var pt = kwProfileType(m);
        replier.reply("🪪 " + sender + "님 프로필\n종류 값: " + (pt === null ? "모름" : pt) + " (" + kwProfileName(pt) + ")\n" +
            (kwNeedsMainProfile(pt) ? "→ 들어올 때 기본 프로필 안내를 받는 종류예요" : "→ 안내 안 받는 종류예요"));
        return true;
    }
    if (t === "/프로필사진" || t.indexOf("/프로필사진 ") === 0) {
        if (!isAdmin(sender)) return true;
        var path = t.substring("/프로필사진".length).trim();
        if (path) {
            if (path.charAt(0) !== "/") { replier.reply("경로는 / 로 시작해야 해요. 예) /프로필사진 /sdcard/Download/안내.jpg"); return true; }
            kwLoad().profilePhoto = path;
            kwSave();
        }
        replier.reply("🖼️ 안내 사진: " + kwPhotoPath() + (path ? " 으로 바꿨어요" : "") + "\n(이 방 마지막 보내기: " + (kwPhotoLast[room] || "아직 없음") + ")\n/프로필사진 시험 — 이 방에 지금 보내 보기");
        return true;
    }
    return false;
}

function kwStatusExtra(room) {
    return [kwStatusExtraProfile(room), "삭제 알림 → " + KW_DEL_TO +
        (kwDelLast ? " (마지막: " + kwDelLast + ")" : "")].filter(function (x) { return x; }).join("\n");
}

function kwStatusExtraProfile(room) {
    return "프로필 안내 사진: " + kwPhotoPath() + " (이 방 마지막 보내기: " + (kwPhotoLast[room] || "아직 없음") + ")\n" +
        "마지막 입장: " + (kwJoinLog[room] || "봇이 켜진 뒤 아직 없음") +
        (NICK_RULE_ROOMS.indexOf(room) !== -1 ? "\n말할 때 오픈프로필 안내: " + (kwOn(room, "profile") ? "켜짐" : "꺼짐") + " (마지막: " + (kwNagLast[room] || "아직 없음") + ")" +
        "\n정각 호출 (" + KW_HOURS.join("·") + "시): " + (kwOn(room, "hour") ? "켜짐" : "꺼짐") + " (마지막: " + (kwHourLast[room] || "아직 없음") + ")" +
        "\n" + kwFixStatus(room) : "");
}

// ═══════════════ 오픈프로필 안내에서 뺄 사람 (오토봇3, 2026-12-05) ═══════════════
// 대화명에 이 말이 들어 있으면 오픈프로필로 들어와도 안내하지 않는다. 띄어쓰기는 보지 않는다
// 닉네임 양식 안내에서 빼는 사람과 같다 (2026-12-05 사용자) — 본체의 NICK_RULE_SKIP 하나만 고치면 둘 다 바뀐다
var KW_PROFILE_SKIP = NICK_RULE_SKIP;
function kwProfileSkip(name) {
    var flat = String(name || "").replace(/\s+/g, "");
    for (var i = 0; i < KW_PROFILE_SKIP.length; i++) {
        if (flat.indexOf(String(KW_PROFILE_SKIP[i]).replace(/\s+/g, "")) !== -1) return true;
    }
    return false;
}

// ═══════════════ 오픈프로필인 사람이 말할 때마다 안내 (오토봇3, 2026-12-07 사용자) ═══════════════
// 오토3·오토3프프(본체의 NICK_RULE_ROOMS)에서 카톡 DB 프로필 종류가 오픈프로필(16)인 사람이 말하면 그때마다 한마디 한다.
// 빼는 사람은 입장 안내와 같다(NICK_RULE_SKIP). /감지 프로필 끄기 로 방마다 끈다. 사진은 들어올 때만 보낸다(말마다 보내면 너무 많다)
var KW_NAG_TEXT = "님, 지금 오픈프로필이에요. 카카오톡 기본 프로필로 바꿔 주세요 🙏";
var kwNagLast = {};     // { 방: "12/7 오후 3:24 이름" } 마지막으로 알린 것 (/감지 에 보인다)

// 봇끼리 주고받으며 끝없이 부르지 않게 (2026-12-07: /단속 뒤 계속 불렀다)
//  ① 봇이 보낸 말이 그대로 되돌아오면 그 사람(id)은 봇 자신 — 안내도, 정각 호출도 하지 않는다 (kwSelfIds, 파일에 저장)
//  ② 한 사람에게는 KW_NAG_COOL_SEC 초에 한 번만 (사람은 거의 말할 때마다, 바로 받아치는 다른 봇과는 주고받기가 멈춘다)
var KW_NAG_COOL_SEC = 60;
var kwSentRecent = [];     // [{t, at}] 봇이 최근에 보낸 말
var kwNagAt = {};          // { 방|id: ms }

function kwNoteSent(text) {
    kwSentRecent.push({ t: String(text).trim(), at: new Date().getTime() });
    if (kwSentRecent.length > 60) kwSentRecent.shift();
}

function kwIsEcho(text) {
    var t = String(text || "").trim(), now = new Date().getTime();
    if (!t) return false;
    for (var i = kwSentRecent.length - 1; i >= 0; i--) {
        if (now - kwSentRecent[i].at > 5 * 60000) break;
        if (kwSentRecent[i].t === t) return true;
    }
    return false;
}

function kwIsSelf(id) {
    var ids = kwLoad().selfIds;
    return !!(id && ids && ids[id]);
}

function kwOpenNag(kroom, room, sender, id, name, text) {
    try {
        if (kwIsSelf(id)) return;
        if (text && kwIsEcho(text)) {
            var st = kwLoad();
            if (!st.selfIds) st.selfIds = {};
            st.selfIds[id] = name;
            kwSave();
            return;
        }
        if (NICK_RULE_ROOMS.indexOf(room) === -1) return;
        if (!kwOn(room, "profile") || kwProfileSkip(name)) return;
        var now = new Date().getTime(), nk = room + "|" + id;
        if (kwNagAt[nk] && now - kwNagAt[nk] < KW_NAG_COOL_SEC * 1000) return;
        var t = kwProfileType(sender);
        if (t === null) t = kwProfileType(kwFindMember(kroom, id, null));
        if (!kwNeedsMainProfile(t)) return;
        kwNagAt[nk] = now;
        kwSend(kroom, room, "⚠️ " + name + KW_NAG_TEXT);
        kwNagLast[room] = kwPhotoTime() + " " + name;
    } catch (e) { kwLastErr = "오픈프로필 안내: " + e; }
}

// ═══════════════ 매시 정각 호출 (오토봇3, 2026-12-07 사용자) ═══════════════
// 오토3·오토3프프에서 오픈프로필(16)이거나 대화명이 양식(nickRuleOk)에 안 맞는 사람을 매시 정각에 "@대화명 " 으로 불러
// 바꿔 달라고 한다. 하루 네 번 — 아침 9시·오후 1시·저녁 6시·밤 10시 정각(KW_HOURS, 한국 시간, 2026-12-07 사용자 — 처음엔 9~22시 매시였다).
// 제외되는 사람(NICK_RULE_SKIP)은 부르지 않는다.
// 사람은 카톡 DB 멤버 목록(지금 방에 있는 사람)에서 찾으므로 봇이 켜진 뒤 그 방에서 카톡 DB 이벤트가 한 번은 와야 한다(kwRooms).
// 정각에서 KW_HOUR_LATE 분 넘게 늦으면(폰이 잠들었던 때) 그 시각은 건너뛴다. 본체의 시계가 kwHourTick 을 부른다.
// /감지 정각 끄기·켜기 (관리자)로 방마다 끈다. 보낸 시각은 감지 기록 파일의 hourNag = { 방: "2026-12-07 15" } (다시 불러와도 두 번 안 보냄)
KW_KINDS["정각"] = "hour";
var KW_HOURS = [9, 13, 18, 22], KW_HOUR_LATE = 10;
var kwHourLast = {};    // { 방: "12/7 오후 3:00 — 오픈프로필 1명 · 닉네임 2명 부름 ✅" } (/감지 에 보인다)

function kwHourKey(now) {
    var d = new Date(now + 9 * 3600000);
    return { key: d.getUTCFullYear() + "-" + (d.getUTCMonth() + 1) + "-" + d.getUTCDate() + " " + d.getUTCHours(),
        h: d.getUTCHours(), m: d.getUTCMinutes() };
}

/** 지금 부를 사람 — { people: [{name, open, nick}…], open: 수, nick: 수 } (방의 카톡 DB 를 모르면 null). 멤버 목록 순서 그대로 */
function kwHourTargets(room) {
    var kroom = kwRooms[room];
    if (!kroom) return null;
    var members = kwList(kroom.getMembers());
    var people = [], open = 0, nick = 0, seen = {};
    for (var i = 0; i < members.length; i++) {
        var m = members[i];
        if (!m) continue;
        try { if (m.isMe) continue; } catch (e) {}
        if (kwIsSelf(kwStr(m.id))) continue;      // 봇 자신 (봇이 보낸 말이 되돌아온 사람)
        var mid = kwStr(m.id);
        var name = kwEffName(room, mid, kwStr(m.name).trim());     // DB 가 옛 이름이면 알림 이름 (2026-12-10)
        // 같은 사람(회원 ID)·같은 이름은 한 번만 (2026-12-07 사용자: 무조건 한 번씩만)
        if (!name || seen[name] || (mid && seen["#" + mid]) || !kwNameOk(kroom, m) || kwProfileSkip(name)) continue;
        seen[name] = true;
        if (mid) seen["#" + mid] = true;
        var pt = kwProfileType(m);
        var p = { name: name, open: kwNeedsMainProfile(pt), nick: !nickRuleOk(room, name) };
        try { kwFixUpdate(kroom, room, mid, name, p.nick, pt); } catch (e) {}     // 안 맞으면 적어 두고, 바뀌었으면 감사 인사 (2026-12-08)
        if (!p.open && !p.nick) continue;
        if (p.open) open++;
        if (p.nick) nick++;
        people.push(p);
    }
    kwFixSave();
    return { people: people, open: open, nick: nick };
}

// 여러 명이면 한 사람씩 차례로 부른다 (2026-12-07 사용자) — 사람마다 "@대화명 할말" 한 통씩, KW_CALL_GAP_MS 간격
var KW_CALL_GAP_MS = 1500;
var KW_CALL_MAX = 30;      // 한 번에 부를 최대 인원 (방마다) — 넘으면 다음 차례에
var kwCallBusy = {};       // { 방: 시작 ms } 부르는 중 (같은 방에서 겹치지 않게, 5분 넘으면 풀림)


// 메시지는 "대화명님, " 으로 시작한다 (2026-12-07 사용자). 봇은 카톡의 진짜 멘션(팝업에서 고르는 @)을 보낼 수 없어
// (알림 답장은 글자만 — StarLight·카톡 DB 플러그인 모두) "@대화명" 으로 써도 알림이 가지 않으므로 "님," 으로 바꿨다. 머리글 메시지는 없다
var KW_NICK_GUIDE = "\n닉네임 양식 : " + NICK_RULE_EXAMPLE + "\n· 본명 가운데 글자를 @ 로\n· ( ) 안에는 디하클 닉네임";
// 프로필이 안 맞으면 프로필 얘기만, 닉네임이 안 맞으면 닉네임 얘기만 (2026-12-07 사용자).
// 한 사람은 한 번에 한 통만 — 둘 다 안 맞으면 한 통에 둘 다 담는다 (2026-12-07 사용자: 무조건 한 번씩만)
// 운영방침상 나갔다가 다시 들어와야 할 수 있다는 말을 붙인다 (2026-12-07 사용자 — 처음엔 "추방 처리될 수 있어요")
var KW_KICK_WARN = "\n⚠️ 운영방침상 바꾸지 않으시면 부득이하게 나갔다가 다시 들어오셔야 할 수 있어요.";
function kwPersonTexts(p) {
    var head = p.name + "님, ";
    if (p.open && p.nick) return [head + "오픈프로필이에요. 카카오톡 기본 프로필로 바꾸고, 닉네임도 양식에 맞게 바꿔 주세요 🙏" + KW_KICK_WARN + KW_NICK_GUIDE];
    if (p.open) return [head + "오픈프로필이에요. 카카오톡 기본 프로필로 바꿔 주세요 🙏" + KW_KICK_WARN];
    if (p.nick) return [head + "닉네임을 양식에 맞게 바꿔 주세요 🙏" + KW_KICK_WARN + KW_NICK_GUIDE];
    return [];
}

/** 차례로 보내기 — done(보낸 통 수, 모두 통 수) */
function kwCallSeq(room, tg, h, done) {
    var now = new Date().getTime();
    if (kwCallBusy[room] && now - kwCallBusy[room] < 5 * 60000) return false;
    kwCallBusy[room] = now;
    var msgs = [];
    for (var i = 0; i < tg.people.length && i < KW_CALL_MAX; i++) msgs = msgs.concat(kwPersonTexts(tg.people[i]));
    var later = PLAT.setTimeout || (typeof setTimeout === "function" ? setTimeout : null);
    var idx = 0, ok = 0;
    if (!msgs.length) { kwCallBusy[room] = 0; if (done) done(0, 0); return true; }
    function next() {
        try { if (kwSend(kwRooms[room], room, msgs[idx])) ok++; } catch (e) {}
        idx++;
        if (idx < msgs.length && later) { later(next, KW_CALL_GAP_MS); return; }
        if (idx < msgs.length) { next(); return; }
        kwCallBusy[room] = 0;
        if (done) { try { done(ok, msgs.length); } catch (e) {} }
    }
    next();
    return true;
}

function kwCountText(tg) {
    return "오픈프로필 " + tg.open + "명 · 닉네임 " + tg.nick + "명";
}

function kwHourTick(now) {
    var k = kwHourKey(now);
    if (KW_HOURS.indexOf(k.h) === -1 || k.m >= KW_HOUR_LATE) return;
    var st = kwLoad();
    if (!st.hourNag) st.hourNag = {};
    for (var i = 0; i < NICK_RULE_ROOMS.length; i++) {
        var room = NICK_RULE_ROOMS[i];
        if (st.hourNag[room] === k.key) continue;
        var when = kwPhotoTime();
        if (!kwOn(room, "hour")) { st.hourNag[room] = k.key; kwSave(); continue; }
        var tg = null;
        try { tg = kwHourTargets(room); } catch (e) { kwHourLast[room] = when + " — 멤버 목록 오류: " + e; continue; }
        if (!tg) { kwHourLast[room] = when + " — 이 방 카톡 DB 를 아직 몰라요 (봇이 켜진 뒤 이 방에서 말이 한 번은 오가야 해요)"; continue; }
        if (!tg.people.length) { st.hourNag[room] = k.key; kwSave(); kwHourLast[room] = when + " — 부를 사람 없음"; continue; }
        if (kwCallBusy[room] && now - kwCallBusy[room] < 5 * 60000) continue;   // 아직 부르는 중 — 끝나면 다음 틱에
        st.hourNag[room] = k.key;
        kwSave();
        kwHourLast[room] = when + " — " + kwCountText(tg) + " 부르는 중";
        (function (room, when, tg) {
            kwCallSeq(room, tg, k.h, function (ok, all) {
                kwHourLast[room] = when + " — " + kwCountText(tg) + " " + (ok === all ? "부름 ✅" : ok + "/" + all + "통만 보냄 ⚠️");
            });
        })(room, when, tg);
    }
}

// 조교방에서 KW_CALL_CMD → 오토3·오토3프프 에서 양식·프로필이 안 맞는 사람만 지금 바로 부른다 (2026-12-07 사용자). 시간대·/감지 정각 끄기 와 상관없이, 누구나, 1분에 한 번
var KW_CALL_FROM = "오토워커 조교방";
var KW_CALL_CMD = "/단속";   // 사용자가 고른 이름 (2026-12-07)
var KW_CALL_COOL_SEC = 60;
var kwCallAt = 0;

function kwCallNow() {
    var now = new Date().getTime();
    if (now - kwCallAt < KW_CALL_COOL_SEC * 1000) return "⏳ 방금 불렀어요. 1분 뒤에 다시 쳐 주세요.";
    kwCallAt = now;
    // 조교방에는 방마다 닉네임 양식·프로필을 따로 나눈 명단을 보여준다 (2026-12-07 사용자). 두 방에 보내는 말은 그대로
    var lines = ["📣 단속 — 한 명씩 차례로 불러요"];
    for (var i = 0; i < NICK_RULE_ROOMS.length; i++) {
        var room = NICK_RULE_ROOMS[i], label = roomLabel(room), tg = null;
        lines.push("");
        try { tg = kwHourTargets(room); } catch (e) { lines.push("[" + label + "] 멤버 목록 오류 ❌"); continue; }
        if (!tg) { lines.push("[" + label + "] 이 방 카톡 DB 를 아직 몰라요 (봇이 켜진 뒤 그 방에서 말이 한 번은 오가야 해요)"); continue; }
        if (!tg.people.length) { lines.push("[" + label + "] 부를 사람 없음 ✅"); continue; }
        var started = kwCallSeq(room, tg, null, null);
        // 단속한 그 시간엔 정각 호출이 또 부르지 않는다 (2026-12-07 사용자: 한 번만)
        if (started) { var hs = kwLoad(); if (!hs.hourNag) hs.hourNag = {}; hs.hourNag[room] = kwHourKey(now).key; kwSave(); }
        lines.push("[" + label + "] " + tg.people.length + "명" + (started ? (tg.people.length > KW_CALL_MAX ? " (이번엔 " + KW_CALL_MAX + "명까지 불러요)" : "") : " — 이미 부르는 중이라 이번엔 안 불러요"));
        lines.push(kwCallList("✏️ 닉네임 양식", tg.people, "nick"));
        lines.push(kwCallList("🪪 프로필 (오픈프로필)", tg.people, "open"));
    }
    return lines.join("\n");
}

/** 명단 한 갈래 — "✏️ 닉네임 양식 2명\n· 영희\n· 박@지" (없으면 "✏️ 닉네임 양식 없음") */
function kwCallList(title, people, kind) {
    var names = [];
    for (var i = 0; i < people.length; i++) if (people[i][kind]) names.push("· " + people[i].name);
    if (!names.length) return title + " 없음";
    return title + " " + names.length + "명\n" + names.join("\n");
}

// ═══════════════ 알림 이름으로 최신 대화명 기억 (오토봇3, 2026-12-10 사용자) ═══════════════
// 카톡 DB 멤버 목록은 대화명을 늦게 고치는 사람이 있다(구*욱(수환) → 구@욱(수환) 으로 바꿨는데 정각 호출·/단속 에 계속 걸렸다).
// 카톡 알림(StarLight 메시지)의 대화명은 바꾼 즉시 새 이름이다. 같은 말이 ① 알림(대화명) ② 카톡 DB(회원 ID) 로 거의 동시에 오므로
// 같은 방·같은 내용으로 짝지어 "이 회원 ID 의 지금 이름" 을 기억해 두고(감지 기록 nameNow), DB 이름 대신 쓴다(kwEffName).
//  · 같은 내용을 여러 사람이 보내 누가 누군지 헷갈리면 짝짓지 않는다
//  · 옛 이름과 글자가 2개 이상 겹치거나(구*욱 → 구@욱), 같은 짝이 두 번 나와야 쓴다 — 엉뚱한 짝을 막는다
//  · 나중에 DB 이름이 바뀌면 DB 를 믿고 기억을 지운다
var KW_PAIR_MS = 30000;
var kwPairN = {}, kwPairK = {};    // { 방: [{t, at, name} …] } 알림 쪽 / { 방: [{t, at, id, db} …] } 카톡 DB 쪽 (메모리)

function kwPairClean(buf, room, now) {
    var a = buf[room] || [], out = [];
    for (var i = 0; i < a.length; i++) if (!a[i].used && now - a[i].at <= KW_PAIR_MS) out.push(a[i]);
    while (out.length > 40) out.shift();
    buf[room] = out;
    return out;
}

/** 본체 response() 가 부른다 — 알림으로 온 말 (대화명이 정확) */
function kwNotifSeen(room, text, sender) {
    if (NICK_RULE_ROOMS.indexOf(room) === -1) return;
    var t = kwStr(text).trim(), name = kwStr(sender).trim();
    if (!t || !name) return;
    var now = new Date().getTime();
    kwPairClean(kwPairN, room, now).push({ t: t, at: now, name: name });
    kwPairTry(room, t, now);
}

/** kwMessage 가 부른다 — 카톡 DB 로 온 말 (회원 ID 가 정확, 이름은 늦을 수 있음) */
function kwDbSeen(room, id, dbName, text) {
    if (NICK_RULE_ROOMS.indexOf(room) === -1 || !id) return;
    var t = kwStr(text).trim();
    if (!t) return;
    var now = new Date().getTime();
    kwPairClean(kwPairK, room, now).push({ t: t, at: now, id: id, db: dbName });
    kwPairTry(room, t, now);
}

function kwPairTry(room, t, now) {
    var N = kwPairClean(kwPairN, room, now), K = kwPairClean(kwPairK, room, now), n = [], k = [], names = {}, ids = {}, nn = 0, ni = 0, i;
    for (i = 0; i < N.length; i++) if (N[i].t === t) { n.push(N[i]); if (!names[N[i].name]) { names[N[i].name] = true; nn++; } }
    for (i = 0; i < K.length; i++) if (K[i].t === t) { k.push(K[i]); if (!ids[K[i].id]) { ids[K[i].id] = true; ni++; } }
    if (!n.length || !k.length) return;
    if (nn > 1 || ni > 1) return;          // 같은 말을 여러 사람이 — 누가 누군지 모른다
    for (i = 0; i < n.length; i++) n[i].used = true;
    for (i = 0; i < k.length; i++) k[i].used = true;
    kwNameSet(room, k[k.length - 1].id, k[k.length - 1].db, n[n.length - 1].name);
}

/** 두 이름에 같이 든 글자(한글·영문·숫자) 수 */
function kwShare(a, b) {
    var seen = {}, n = 0, s = String(a || ""), o = String(b || "");
    for (var i = 0; i < s.length; i++) {
        var c = s.charAt(i);
        if (!/[가-힣A-Za-z0-9]/.test(c) || seen[c]) continue;
        seen[c] = true;
        if (o.indexOf(c) !== -1) n++;
    }
    return n;
}

function kwNameNow(room) {
    var s = kwLoad();
    if (!s.nameNow) s.nameNow = {};
    if (!s.nameNow[room]) s.nameNow[room] = {};
    return s.nameNow[room];
}

function kwNameSet(room, id, db, name) {
    if (!id || !name) return;
    var m = kwNameNow(room), r = m[id];
    if (name === db) { if (r) { delete m[id]; kwSave(); } return; }
    if (r && r.db === db && r.name === name) r.n = (r.n || 1) + 1;
    else r = m[id] = { name: name, db: db, n: 1 };
    r.at = new Date().getTime();
    var was = !!r.ok;
    r.ok = r.n >= 2 || kwShare(db, name) >= 2;
    kwSave();
    if (r.ok && !was && kwRooms[room]) {
        // 새 이름이 양식에 맞으면 감사 인사를 기다리던 사람에게 지금 인사한다 (프로필은 여기서 모르므로 그대로)
        try { kwFixUpdate(kwRooms[room], room, id, name, !nickRuleOk(room, name)); } catch (e) { kwLastErr = "감사 인사: " + e; }
        kwFixSave();
    }
}

/** 이 회원의 지금 대화명 — 알림으로 확인한 새 이름이 있으면 그것, 아니면 카톡 DB 이름 */
function kwEffName(room, id, dbName) {
    if (!id) return dbName;
    var s = kwLoad(), m = s.nameNow && s.nameNow[room], r = m && m[id];
    if (!r) return dbName;
    if (r.db !== dbName) {                  // DB 이름이 바뀌었다 — 이제 DB 를 믿는다
        if (dbName) { delete m[id]; kwSave(); }
        return dbName;
    }
    return r.ok ? r.name : dbName;
}

function kwNameNowCount(room) {
    var m = (kwLoad().nameNow || {})[room] || {}, n = 0;
    for (var k in m) if (m.hasOwnProperty(k) && m[k].ok) n++;
    return n;
}

// ═══════════════ 조교방 /갱신 — 명단 다시 읽기 (오토봇3, 2026-12-10 사용자) ═══════════════
// 오토3·오토3프프(NICK_RULE_ROOMS)의 카톡 DB 멤버 목록을 지금 다시 읽어 감지 기록(입장 "돌아오신걸"·/닉변감지 가 쓰는 명단)을 맞춘다.
//  · 기록에 없던 사람은 새로 적고, 대화명이 바뀐 사람은 바뀐 이름으로(닉변 기록에도 남는다) — 방에는 아무 말도 안 한다
//  · 목록에 없는 사람(나간 사람)의 기록은 지우지 않는다(다시 들어오면 "돌아오신걸")
//  · 감사 인사를 기다리던 사람도 같이 본다(바꿨으면 그 방에 인사, 나갔으면 지움)
// 조교방에서만, 누구나, 1분에 한 번. 목록이 비어 오면 아무것도 바꾸지 않는다
var KW_RESYNC_CMD = "/갱신";   // 사용자가 고른 이름 (2026-12-10)
var kwResyncAt = 0;

function kwResyncRoom(room) {
    var kroom = kwRooms[room], label = roomLabel(room);
    if (!kroom) return "[" + label + "] 이 방 카톡 DB 를 아직 몰라요 (봇이 켜진 뒤 그 방에서 말이 한 번은 오가야 해요)";
    var members;
    try { members = kwList(kroom.getMembers()); } catch (e) { return "[" + label + "] 멤버 목록 오류 ❌ " + e; }
    if (!members.length) return "[" + label + "] 멤버 목록이 비어 왔어요 — 아무것도 안 바꿨어요";
    var rd = kwRoomData(room), now = new Date().getTime(), seen = {}, n = 0, added = 0, renamed = [];
    var wait = kwFixWait(room);
    for (var i = 0; i < members.length; i++) {
        var m = members[i];
        if (!m) continue;
        var id = kwStr(m.id), name = kwEffName(room, kwStr(m.id), kwStr(m.name).trim());
        if (!id || !name || seen[id] || m.isMe || kwIsSelf(id) || !kwNameOk(kroom, m)) continue;
        seen[id] = true;
        n++;
        if (!rd.users[id]) { rd.users[id] = { name: name, last: name, at: now, seed: true }; added++; }
        else {
            var old = kwSeeName(rd, id, name, now);
            if (old) renamed.push(old + " → " + name);
        }
        if (wait[id]) { try { kwFixUpdate(kroom, room, id, name, !nickRuleOk(room, name), kwProfileType(m)); } catch (e) { kwLastErr = "감사 인사: " + e; } }
    }
    for (var w in wait) if (wait.hasOwnProperty(w) && !seen[w]) { delete wait[w]; kwFixDirty = true; }     // 나간 사람
    rd.seeded = true;
    var gone = 0;
    for (var u in rd.users) if (rd.users.hasOwnProperty(u) && !seen[u]) gone++;
    kwSave();
    kwFixSave();
    var out = ["[" + label + "] 지금 " + n + "명",
        "· 새로 적은 사람 " + added + "명",
        "· 대화명이 바뀐 사람 " + renamed.length + "명"];
    for (var r = 0; r < renamed.length && r < 15; r++) out.push("   " + renamed[r]);
    if (renamed.length > 15) out.push("   … 외 " + (renamed.length - 15) + "명");
    out.push("· 지금은 방에 없는 기록 " + gone + "명 (나간 사람 — 기록은 남겨 둬요)");
    return out.join("\n");
}

function kwResyncNow() {
    var now = new Date().getTime();
    if (now - kwResyncAt < 60000) return "⏳ 방금 갱신했어요. 1분 뒤에 다시 쳐 주세요.";
    kwResyncAt = now;
    var lines = ["🔄 명단 갱신 — 카톡 멤버 목록을 다시 읽었어요"];
    for (var i = 0; i < NICK_RULE_ROOMS.length; i++) {
        lines.push("");
        try { lines.push(kwResyncRoom(NICK_RULE_ROOMS[i])); } catch (e) { lines.push("[" + roomLabel(NICK_RULE_ROOMS[i]) + "] 오류 ❌ " + e); }
    }
    return lines.join("\n");
}

// ═══════════════ 규정대로 바꾸면 감사 인사 (오토봇3, 2026-12-08 사용자) ═══════════════
// 닉네임 양식·오픈프로필이 안 맞는다고 본 사람(말할 때, 정각 호출·/단속 의 멤버 목록)을 감지 기록 fixWait 에 적어 두고,
// 양식에 맞는 대화명·기본 프로필로 바뀐 것을 보면 그 방에 "OO님 닉네임이 정상적으로 변경되었습니다. 감사합니다."
// (프로필도 같은 꼴, 둘 다 한꺼번에 바뀌었으면 한 통에 두 줄 — 이름은 바꾼 뒤 대화명). 원래 맞던 사람에겐 아무 말도 안 한다.
// 카톡은 대화명·프로필을 바꾼 순간을 알려 주지 않는다(카톡 DB 플러그인에도 그런 이벤트가 없다 — 대화 기록에 줄이 안 남아서)
// → ① 그 사람이 말할 때(kwFixSee) ② 1분마다 멤버 목록(kwFixTick, 본체 시계가 부른다) 에서 본다.
// 안전장치(사용자와 정함): 기다리는 사람이 있는 방만 목록을 읽고, 읽기가 1초 넘게 걸리면 5분마다로 늦춘다. /감지 에 상태 줄.
// 목록에 없는 사람은 나간 것으로 보고 지운다(목록이 비어 오면 아무것도 안 바꾼다). 감사 인사 뒤 다시 어기면 다시 기다린다.
// fixWait = { 방: { 회원 ID: { nick: 양식 안 맞음, open: 오픈프로필, name, at } } }
var KW_FIX_EVERY = 60000, KW_FIX_SLOW_EVERY = 300000, KW_FIX_SLOW_MS = 1000;
var kwFixEveryNow = KW_FIX_EVERY;
var kwFixNext = 0;
var kwFixLast = {};     // { 방: "12/8 오후 3:24 · 12ms" } 마지막 목록 확인
var kwFixSaid = {};     // { 방: "12/8 오후 3:24 이름" } 마지막 감사 인사
var kwFixDirty = false;

function kwFixWait(room) {
    var st = kwLoad();
    if (!st.fixWait) st.fixWait = {};
    if (!st.fixWait[room]) st.fixWait[room] = {};
    return st.fixWait[room];
}

function kwFixSave() {
    if (!kwFixDirty) return;
    kwFixDirty = false;
    try { kwSave(); } catch (e) {}
}

/** 지금 본 모습으로 갱신 — 기다리던 것이 맞게 바뀌었으면 감사 인사. t = 카톡 DB 프로필 종류(모르면 null — 프로필은 판단 안 함) */
function kwFixUpdate(kroom, room, id, name, nickBad, t) {
    if (!id || NICK_RULE_ROOMS.indexOf(room) === -1 || kwIsSelf(id)) return;
    var wait = kwFixWait(room), w = wait[id] || null;
    if (kwProfileSkip(name)) { if (w) { delete wait[id]; kwFixDirty = true; } return; }
    var openBad = t !== null && kwNeedsMainProfile(t);
    var lines = [];
    if (w && w.nick && !nickBad) lines.push(name + "님 닉네임이 정상적으로 변경되었습니다. 감사합니다.");
    if (w && w.open && t !== null && !openBad) lines.push(name + "님 프로필이 정상적으로 변경되었습니다. 감사합니다.");
    var nick = !!nickBad, open = openBad || !!(w && w.open && t === null);
    if (nick || open) {
        if (!w || w.nick !== nick || w.open !== open || w.name !== name) {
            wait[id] = { nick: nick, open: open, name: name, at: (w && w.at) || new Date().getTime() };
            kwFixDirty = true;
        }
    } else if (w) {
        delete wait[id];
        kwFixDirty = true;
    }
    if (lines.length) {
        kwSend(kroom, room, lines.join("\n"));
        kwFixSaid[room] = kwPhotoTime() + " " + name;
    }
}

/** 말할 때 (kwMessage 끝) */
function kwFixSee(kroom, room, user, id, name) {
    try {
        if (NICK_RULE_ROOMS.indexOf(room) === -1) return;
        var t = kwProfileType(user);
        if (t === null) t = kwProfileType(kwFindMember(kroom, id, null));
        kwFixUpdate(kroom, room, id, name, !nickRuleOk(room, name), t);
        kwFixSave();
    } catch (e) { kwLastErr = "감사 인사: " + e; }
}

function kwFixCount(wait) {
    var n = 0;
    for (var k in wait) if (wait.hasOwnProperty(k)) n++;
    return n;
}

/** 1분마다 (느리면 5분마다) — 기다리는 사람이 있는 방의 멤버 목록에서 바뀐 것을 찾는다 */
function kwFixTick(now) {
    if (now < kwFixNext) return;
    kwFixNext = now + kwFixEveryNow;
    var st = kwLoad();
    if (!st.fixWait) return;
    var read = false, slow = false;
    for (var i = 0; i < NICK_RULE_ROOMS.length; i++) {
        var room = NICK_RULE_ROOMS[i], wait = st.fixWait[room];
        if (!wait || !kwFixCount(wait)) continue;
        var kroom = kwRooms[room];
        if (!kroom) continue;
        var t0 = new Date().getTime(), members = [];
        try { members = kwList(kroom.getMembers()); } catch (e) { kwFixLast[room] = kwPhotoTime() + " 멤버 목록 오류: " + e; continue; }
        var dt = new Date().getTime() - t0;
        read = true;
        if (dt > KW_FIX_SLOW_MS) slow = true;
        kwFixLast[room] = kwPhotoTime() + " · " + dt + "ms";
        if (!members.length) continue;
        var byId = {};
        for (var j = 0; j < members.length; j++) {
            var m = members[j];
            if (m && kwStr(m.id)) byId[kwStr(m.id)] = m;
        }
        for (var id in wait) {
            if (!wait.hasOwnProperty(id)) continue;
            var mm = byId[id];
            if (!mm) { delete wait[id]; kwFixDirty = true; continue; }     // 나간 사람
            if (!kwNameOk(kroom, mm)) continue;
            var nm = kwEffName(room, id, kwStr(mm.name).trim());
            if (!nm) continue;
            try { kwFixUpdate(kroom, room, id, nm, !nickRuleOk(room, nm), kwProfileType(mm)); } catch (e) { kwLastErr = "감사 인사: " + e; }
        }
    }
    if (read) {
        kwFixEveryNow = slow ? KW_FIX_SLOW_EVERY : KW_FIX_EVERY;
        kwFixNext = now + kwFixEveryNow;
    }
    kwFixSave();
}

/** /감지 한 줄 */
function kwFixStatus(room) {
    var wait = (kwLoad().fixWait || {})[room] || {};
    return "바꾸면 감사 인사: 기다리는 사람 " + kwFixCount(wait) + "명 · " +
        (kwFixEveryNow === KW_FIX_EVERY ? "1분" : "5분 (목록 읽기가 느려서)") + "마다 확인" +
        " (마지막 확인: " + (kwFixLast[room] || "아직 없음") + " · 마지막 인사: " + (kwFixSaid[room] || "아직 없음") + ")" +
        "\n알림 이름으로 바로잡은 대화명: " + kwNameNowCount(room) + "명 (카톡 DB 가 옛 이름인 사람)";
}

// ═══════════════ /닉변감지 날짜별 (오토봇3, 2026-12-06) ═══════════════
function kwNickText(room) {
    var rd = kwLoad().rooms[room];
    if (!rd) return null;
    var recs = [];
    for (var id in rd.users) if (rd.users.hasOwnProperty(id)) recs.push(rd.users[id]);
    return nickByDayText(recs) || "🕵️ 닉변 감지\n아직 대화명을 바꾼 사람이 없어요.";
}

// ═══════════════ 삭제 감지 알림은 조교방으로만 (오토봇3, 2026-12-03) ═══════════════
// 오토3·오토3프프에서 지운 것을 KW_DEL_TO 방에만 알린다 (지운 방에는 아무 말도 안 한다). 조교방 자신에서 지운 건 알리지 않는다.
// "[오토3사담방]" 처럼 지운 방 이름을 앞에 붙인다. /감지 삭제 끄기 는 지운 방에서 친다.
var KW_DEL_TO = "오토워커 조교방";
// 지운 사람 대화명에 이 말이 들어 있으면 알리지 않는다 — 조교·스태프·강사 (2026-12-04 사용자). 띄어쓰기는 보지 않는다
// 닉네임 양식 안내에서 빼는 사람(NICK_RULE_SKIP)도 함께 뺀다 (2026-12-05 사용자 — 오픈채팅봇·마케터제이 등)
var KW_DEL_SKIP = ["조교", "스태프", "개발남", "유랑"].concat(NICK_RULE_SKIP);
var kwDelLast = "";        // 마지막 삭제 알림 결과 (/감지 에 보인다)
// 알린 삭제는 감지 기록 파일의 dels 에 모아 두고 조교방 /삭제내역 으로 본다 (2026-12-04 사용자)
var KW_DEL_KEEP = 300;     // 모아 둘 최대 개수 (넘으면 오래된 것부터 버림)
var KW_DEL_SHOW = 20;      // /삭제내역 에 보여 줄 개수 (/삭제내역 50 처럼 늘릴 수 있음)
var KW_DEL_SHOW_MAX = 50;

function kwDelSkip(name) {
    var flat = String(name || "").replace(/\s+/g, "");
    for (var i = 0; i < KW_DEL_SKIP.length; i++) {
        if (flat.indexOf(String(KW_DEL_SKIP[i]).replace(/\s+/g, "")) !== -1) return true;
    }
    return false;
}

function kwDelDeliver(room, text, name, body) {
    var to = KW_DEL_TO;
    if (room === to) return false;     // 조교방에서 지운 건 알리지 않는다 (2026-12-03 사용자)
    if (kwDelSkip(name)) return false; // 조교·스태프·개발남·유랑이 지운 건 알리지 않는다 (2026-12-04 사용자)
    // /삭제내역 용으로 모아 둔다 — 보내기가 실패해도 남는다
    try {
        var st = kwLoad();
        if (!st.dels || !st.dels.length) st.dels = [];
        st.dels.push({ at: new Date().getTime(), room: room, name: String(name || ""), body: String(body || "") });
        if (st.dels.length > KW_DEL_KEEP) st.dels.splice(0, st.dels.length - KW_DEL_KEEP);
        kwSave();
    } catch (e) {}
    var t = text.replace(/^🗑️ /, "🗑️ [" + roomLabel(room) + "] ");
    var ok = false;
    // ① 조교방에서 온 카톡 DB 이벤트의 방 → ② 로더의 먼저 말 걸기(봇 send·Chat.findRoom) → ③ 조교방 마지막 메시지의 방
    try { if (kwRooms[to] && kwRooms[to].send(String(t))) ok = true; } catch (e) {}
    if (!ok) { try { ok = !!(PLAT.send && PLAT.send(to, String(t))); } catch (e) {} }
    if (!ok) { try { var rp = kwMediaReplier[to]; if (rp) { rp.reply(String(t)); ok = true; } } catch (e) {} }
    var d = new Date(new Date().getTime() + 9 * 3600000);
    kwDelLast = (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + " " + d.getUTCHours() + ":" + kstPad(d.getUTCMinutes()) +
        " [" + roomLabel(room) + "] " + (ok ? "보냄 ✅" : "못 보냄 ❌");
    if (!ok) kwLastErr = "삭제 알림을 " + to + " 에 못 보냈어요 (그 방에서 한 번 말이 오가면 보낼 길이 생겨요)";
    return ok;
}

/** 조교방 /삭제내역 [개수|이름] — 모아 둔 지운 메시지, 최근 것부터 */
function kwDelListText(arg) {
    var all = kwLoad().dels || [];
    arg = String(arg || "").trim();
    var n = KW_DEL_SHOW, who = "";
    if (/^\d+$/.test(arg)) n = Math.max(1, Math.min(KW_DEL_SHOW_MAX, Number(arg)));
    else if (arg) who = arg.replace(/\s+/g, "");
    var picked = [];
    for (var i = all.length - 1; i >= 0 && picked.length < n; i--) {
        var d = all[i];
        if (who && String(d.name || "").replace(/\s+/g, "").indexOf(who) === -1) continue;
        picked.push(d);
    }
    if (!picked.length) {
        return who ? "🗑️ 「" + arg + "」 님이 지운 메시지가 없어요." :
            "🗑️ 아직 지운 메시지가 없어요.\n(봇이 켜진 동안 " + roomLabels(["오토3", "오토3프프"]) + " 에서 지운 것부터 모아요)";
    }
    var lines = [];
    for (var j = 0; j < picked.length; j++) {
        var p = picked[j], k = new Date(Number(p.at) + 9 * 3600000);
        lines.push((k.getUTCMonth() + 1) + "/" + k.getUTCDate() + " " + k.getUTCHours() + ":" + kstPad(k.getUTCMinutes()) +
            " [" + roomLabel(p.room) + "] " + (p.name || "누군가") + "\n └ " + String(p.body || "").replace(/\n/g, "\n    "));
    }
    return "🗑️ 지운 메시지" + (who ? " · " + arg : "") + " (최근 " + picked.length + "개" +
        (who ? "" : " · 모두 " + all.length + "개") + ")\n━━━━━━━━━━\n" + lines.join("\n\n");
}

// 로더가 준 방 목록 (비어 있으면 본체 기본값)
if (__ROOMS__ && __ROOMS__.length > 0) ROOMS = __ROOMS__;

// 스크립트가 켜질 때 미리 받아둔다 (기다리지 않고 백그라운드로)
runAsync(function () { return loadData(); });

return {
    response: function (room, msg, sender, isGroupChat, replier, who) {
        try { if (kwCommand(room, msg, sender, replier)) return; } catch (e) { kwLastErr = String(e); }
        return response(room, msg, sender, isGroupChat, replier, who);
    },
    kakao: { joined: kwJoined, left: kwLeft, message: kwMessage, deleted: kwDeleted, status: kwStatusText },
    version: BOT_VER,
    rooms: function () { return ROOMS.concat(EXTRA_ROOMS); },
    reload: function () { return loadData(); },
    status: function () {
        return {
            dataFrom: DATA_FROM,
            lastOkAt: lastOkAt ? lastOkAt.toLocaleString() : null,
            loadErr: lastLoadErr, logErr: lastLogErr,
            regErr: lastRegErr, peopleErr: lastPeopleErr
        };
    }
};
}
