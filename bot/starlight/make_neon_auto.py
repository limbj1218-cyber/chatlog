# 메신저봇R 용 bot/오토봇.js 를 StarLight(NeonJS) 용 bot/starlight/오토봇.js 로 바꾼다.
# 자동응답 로직은 그대로 두고 폰 기능(파일·네트워크·백그라운드·앱 등록)만 __PLAT__ 으로 바꾼다.
# 사용 (저장소 맨 위에서): python bot/starlight/make_neon_auto.py [오토봇|오토봇3]   (생략하면 오토봇)
#   오토봇3(2026-12-02, 오토3·오토3프프) 은 bot/오토봇3.js → bot/starlight/오토봇3.js, 감지 기록은 auto3_kakao.json
import io, os, re, sys

NAME = sys.argv[1] if len(sys.argv) > 1 else '오토봇'
KW_FILE = {'오토봇': 'auto_kakao.json', '오토봇3': 'auto3_kakao.json'}[NAME]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'bot', NAME + '.js')
DST = os.path.join(ROOT, 'bot', 'starlight', NAME + '.js')
s = io.open(SRC, encoding='utf-8').read()


def cut(start_marker, end_marker, new, include_end=False):
    """start_marker 부터 end_marker 앞(또는 포함)까지를 new 로 바꾼다. end_marker 가 None 이면 끝까지."""
    global s
    assert s.count(start_marker) == 1, start_marker
    a = s.index(start_marker)
    b = len(s) if end_marker is None else s.index(end_marker, a)
    if include_end and end_marker is not None:
        b += len(end_marker)
    s = s[:a] + new + s[b:]


def rep(a, b):
    global s
    assert s.count(a) == 1, (a[:80], s.count(a))
    s = s.replace(a, b)


# ── 0. 머리 주석의 호환성 안내 ──
cut(' *  ◆ 호환성', ' * ═══════════════════════════════════════════════════════════\n */',
r''' *  ◆ StarLight(NeonJS) 판 (2026-11-16) — bot/오토봇.js(메신저봇R 판)를 그대로 두고 따로 만든 것
 *    - 이 파일은 ES 모듈이다. 내보낸 함수 하나(export default)에 본체 전체가 들어 있고,
 *      로더(bot/starlight/오토봇로더.js)가 (방 목록, 폰 기능 __PLAT__) 을 넘겨 부른다.
 *    - 파일·네트워크는 전부 __PLAT__ 으로만 한다 (java·FileStream·Thread 없음).
 *    - 자동응답 로직은 메신저봇R 판과 같다. 메신저봇R 판을 고치면
 *      python bot/starlight/make_neon_auto.py 로 다시 만든다.
 *    - NeonJS 는 한 번에 한 작업만 돌리므로 메시지가 동시에 처리될 일이 없다.
''')
if NAME != '오토봇':   # 머리 주석의 파일 이름도 맞춘다
    rep('bot/오토봇.js(메신저봇R 판)', 'bot/%s.js(메신저봇R 판)' % NAME)
    rep('bot/starlight/오토봇로더.js', 'bot/starlight/%s로더.js' % NAME)
    rep('make_neon_auto.py 로 다시', 'make_neon_auto.py %s 로 다시' % NAME)

# ── 1. 파일·네트워크·백그라운드 ──
HAS_GH = 'function ghPutFile(' in s   # 오토봇3: 매일 대화 요약을 깃헙에 올린다 (2026-12-03)
HAS_EXISTS = 'function mediaExists(' in s   # 오토봇3: 사진 파일이 있는지 (시간표.jpg/png, 2026-12-05)
HAS_CLOCK = 'function startClock(' in s   # 오토봇3: 요약 9시·15시 시계·깃헙 파일 확인·먼저 말 걸기 (2026-12-03)
cut('// ═══════════════ 앱 호환 계층 ═══════════════',
    '// ═══════════════ 자동응답 데이터 ═══════════════',
r'''// ═══════════════ 앱 호환 계층 (StarLight NeonJS) ═══════════════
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
var CACHE_FILE = "오토봇캐시.json";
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

''')

if HAS_GH:   # 깃헙에 파일 올리기 — 메신저봇R 판의 스레드+java.net 대신 fetch (await 하는 동안 다른 메시지는 그대로 처리된다)
    rep('// ═══════════════ 자동응답 데이터 ═══════════════',
r'''/**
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

// ═══════════════ 자동응답 데이터 ═══════════════''')

if HAS_EXISTS:   # 폰 파일이 있는지 — 로더 코어의 PLAT.exists (옛 코어엔 없어서 null = 모름)
    rep('// ═══════════════ 자동응답 데이터 ═══════════════',
r'''/** 폰에 그 파일이 있는지 — true/false, 알 수 없으면 null (로더 코어 core-1203-2 부터 PLAT.exists) */
function mediaExists(path) {
    try { if (typeof PLAT.exists === "function") { var r = PLAT.exists(String(path)); return r === null || r === undefined ? null : !!r; } } catch (e) {}
    return null;
}

// ═══════════════ 자동응답 데이터 ═══════════════''')

if HAS_CLOCK:   # 요약 시계 — 메신저봇R 판의 java Timer·스레드 대신 setInterval·fetch·로더의 PLAT.send
    rep('// ═══════════════ 자동응답 데이터 ═══════════════',
r'''/** 깃헙 저장소에 그 파일이 아직 있는지 → done(true/false, 모르면 null) */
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

// ═══════════════ 자동응답 데이터 ═══════════════''')

if NAME != '오토봇':   # 캐시 파일 이름도 봇 이름으로 (메신저봇R 판·로더 코어의 가져오기와 같게)
    rep('var CACHE_FILE = "오토봇캐시.json";', 'var CACHE_FILE = "%s캐시.json";' % NAME)

# ── 2. 깃헙에서 받아오기는 async ──
rep('''function loadData() {
    lastLoadAt = new Date().getTime();
    try {
        // 중간 캐시된 옛 내용이 오지 않도록 시각을 붙인다
        var txt = fetchText(DATA_URL + "?t=" + lastLoadAt);''',
    '''async function loadData() {
    lastLoadAt = new Date().getTime();
    try {
        // 중간 캐시된 옛 내용이 오지 않도록 시각을 붙인다
        var txt = await fetchText(DATA_URL + "?t=" + lastLoadAt);''')
rep('    runAsync(function () { loadData(); });\n}',
    '    runAsync(function () { return loadData(); });\n}')
rep('            if (DATA === null) { runAsync(function () { return loadData(); }); return; }\n'
    if '            if (DATA === null) { runAsync(function () { return loadData(); }); return; }\n' in s
    else '            if (DATA === null) { runAsync(function () { loadData(); }); return; }\n',
    '            if (DATA === null) { runAsync(function () { return loadData(); }); return; }\n')

# ── 3. 앱 직접 등록·옛 타이머 끄기를 빼고 내보낸 함수로 닫는다 ──
# (오토봇3 엔 옛 카페 타이머 끄기 줄이 없어서 그 다음 줄부터 잘라 낸다)
cut('\n// 예전 오토봇(카페 알림이 들어 있던 버전)이 걸어둔 타이머 끄기.' if NAME == '오토봇' else
    '\n// 스크립트가 켜질 때 미리 받아둔다 (여기서는 기다려도 된다)', None,
r'''
// 로더가 준 방 목록 (비어 있으면 본체 기본값)
if (__ROOMS__ && __ROOMS__.length > 0) ROOMS = __ROOMS__;

// 스크립트가 켜질 때 미리 받아둔다 (기다리지 않고 백그라운드로)
runAsync(function () { return loadData(); });

return {
    response: response,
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
''')

# ── 4. 입퇴장·닉변·삭제 감지 (KakaoDB 플러그인, 2026-11-16 — 게임봇과 같은 조각) ──
# bot/starlight/kakaodb_watch.js 를 넣고, response 앞에서 /감지·/닉변감지 를 먼저 본다.
# 알림은 일어난 그 방에 바로 보낸다 (사용자가 정함). 방은 inRooms() = ROOMS + EXTRA_ROOMS.
KW = io.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kakaodb_watch.js'), encoding='utf-8').read()
KW = KW.replace('__KW_FILE__', KW_FILE)
# 오토봇만: 오픈프로필로 들어온 사람에게 기본 프로필로 바꿔 달라는 안내 + 폰에 저장된 사진
KW += '\n' + io.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kakaodb_auto_profile.js'), encoding='utf-8').read()
if NAME == '오토봇3':
    # 오픈프로필 안내에서 뺄 사람 = 닉네임 양식 안내에서 빼는 사람(NICK_RULE_SKIP)과 같다 (2026-12-05 사용자) — 대화명에 들어 있으면, 띄어쓰기는 보지 않는다
    P1 = '    var id = kwStr(member.id), name = kwStr(member.name) || "새 멤버";\n'
    assert KW.count(P1) == 1, 'kwProfileNotice 첫 줄'
    KW = KW.replace(P1, P1 + '    if (kwProfileSkip(name)) { kwJoinNote(room, name, "제외된 이름 → 안내 안 함"); return; }\n')
    P2 = '    function notify(who) {\n'
    assert KW.count(P2) == 1, 'notify'
    KW = KW.replace(P2, P2 + '        if (kwProfileSkip(who)) { kwJoinNote(room, who, seen.join(" · ") + " → 제외된 이름이라 안내 안 함"); return; }\n')
    KW += r'''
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
'''
    # 오픈프로필(16)인 사람이 말할 때마다 기본 프로필로 바꾸라고 알린다 (2026-12-07 사용자) — 카톡 DB 메시지 처리(kwMessage) 끝에서
    M = '        kwSend(event.room, room, "🔄 대화명 변경: " + chain);\n    }\n}\n'
    assert KW.count(M) == 1, 'kwMessage 끝'
    KW = KW.replace(M, M[:-2] + '    kwOpenNag(event.room, room, s, id, name, kwStr(msg.text));\n'
                    '    kwFixSee(event.room, room, s, id, name);     // 규정대로 바꿨으면 감사 인사 (2026-12-08)\n}\n')
    # 봇이 보낸 말을 적어 둔다 — 그 말이 카톡 DB 메시지로 되돌아오면 봇 자신이다 (2026-12-07: /단속 뒤 계속 부름)
    # 카톡 DB 로 온 말을 알림과 짝짓고, DB 이름이 옛 것이면 알림 이름을 쓴다 (2026-12-10 사용자: 구*욱 → 구@욱)
    Q = '    if (!kwNameOk(event.room, s)) return;      // 오픈채팅인데 친구 이름이 온 것 — 대화명으로 치지 않는다\n'
    assert KW.count(Q) == 1, 'kwMessage kwNameOk'
    KW = KW.replace(Q, Q + '    kwDbSeen(room, id, name, kwStr(msg.text));\n    name = kwEffName(room, id, name);\n')
    S = 'function kwSend(kroom, room, text) {\n'
    assert KW.count(S) == 1, 'kwSend'
    KW = KW.replace(S, S + '    kwNoteSent(text);\n')
    # 조교방 명령(KW_CALL_CMD) → 오토3·오토3프프 에서 지금 바로 부른다 (2026-12-07 사용자) — 아래 kwCallNow
    C = '    if (t === "/감지") { replier.reply(kwStatusText(room)); return true; }\n'
    assert KW.count(C) == 1, 'kwCommand /감지'
    KW = KW.replace(C, C + '    if (t === KW_CALL_CMD && room === KW_CALL_FROM) { replier.reply(kwCallNow()); return true; }\n'
                          '    if (t === KW_RESYNC_CMD && room === KW_CALL_FROM) { replier.reply(kwResyncNow()); return true; }\n')
    # /감지 에 "말할 때 오픈프로필 안내" 줄 (오토3·오토3프프)
    Z = '"마지막 입장: " + (kwJoinLog[room] || "봇이 켜진 뒤 아직 없음");\n'
    assert KW.count(Z) == 1, 'kwStatusExtra'
    KW = KW.replace(Z, Z[:-2] + ' +\n        (NICK_RULE_ROOMS.indexOf(room) !== -1 ? "\\n말할 때 오픈프로필 안내: " + (kwOn(room, "profile") ? "켜짐" : "꺼짐") + " (마지막: " + (kwNagLast[room] || "아직 없음") + ")" +\n        "\\n정각 호출 (" + KW_HOURS.join("·") + "시): " + (kwOn(room, "hour") ? "켜짐" : "꺼짐") + " (마지막: " + (kwHourLast[room] || "아직 없음") + ")" +\n        "\\n" + kwFixStatus(room) : "");\n')
    KW += r"""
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
"""
    # /닉변감지 를 날짜별로 (2026-12-06 사용자) — 바뀔 때 날짜를 남기고(nickAddChg) 본체의 nickByDayText 로 보여준다
    H = '    if (rec.hist[rec.hist.length - 1] !== name) rec.hist.push(name);\n'
    assert KW.count(H) == 1, 'kwAddHist'
    KW = KW.replace(H, '    if (rec.hist[rec.hist.length - 1] !== name) { nickAddChg(rec, rec.hist[rec.hist.length - 1], name); rec.hist.push(name); }\n')
    F = 'function kwNickText(room) {\n'
    assert KW.count(F) == 1, 'kwNickText 함수'
    KW = KW.replace(F, 'function kwNickTextOld(room) {   // 오토봇3 은 아래 날짜별 kwNickText 를 쓴다\n')
    KW += '''
// ═══════════════ /닉변감지 날짜별 (오토봇3, 2026-12-06) ═══════════════
function kwNickText(room) {
    var rd = kwLoad().rooms[room];
    if (!rd) return null;
    var recs = [];
    for (var id in rd.users) if (rd.users.hasOwnProperty(id)) recs.push(rd.users[id]);
    return nickByDayText(recs) || "🕵️ 닉변 감지\\n아직 대화명을 바꾼 사람이 없어요.";
}
'''
    # 조교방의 /닉변감지 는 사담방(오토3) 기록을 보여준다 (2026-12-06 사용자) — 본체의 nickViewRoom·nickViewLabel
    N = '        var txt = kwNickText(room);\n'
    assert KW.count(N) == 1, 'kwNickText'
    KW = KW.replace(N, '        var txt = nickViewLabel(room, kwNickText(nickViewRoom(room)));\n')
    # 삭제 감지 알림은 일어난 방이 아니라 오토워커 조교방으로만 보낸다 (2026-12-03 사용자) — 어느 방에서 지웠는지 앞에 붙인다
    A = '    kwSend(event.room, room, "🗑️ " + name + "님이 메시지를 지웠어요\\n" + body);\n'
    assert KW.count(A) == 1, 'kwDeleted 보내기 줄'
    KW = KW.replace(A, '    kwDelDeliver(room, "🗑️ " + name + "님이 메시지를 지웠어요\\n" + body, name, body);\n')
    KW += r'''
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
'''
    # /감지 에 삭제 알림 받는 방과 마지막 결과를 보인다 (오픈프로필 조각의 kwStatusExtra 뒤에 붙인다)
    B = 'function kwStatusExtra(room) {'
    assert KW.count(B) == 1, 'kwStatusExtra'
    KW = KW.replace(B, 'function kwStatusExtra(room) {\n    return [kwStatusExtraProfile(room), "삭제 알림 → " + KW_DEL_TO +\n'
                       '        (kwDelLast ? " (마지막: " + kwDelLast + ")" : "")].filter(function (x) { return x; }).join("\\n");\n}\n\n'
                       'function kwStatusExtraProfile(room) {')

assert 'function isAdmin(' not in s
KW = r'''// /감지 켜고 끄기를 할 수 있는 사람 — 오토봇엔 관리자 목록이 따로 없어서 여기서 정한다 (대화명에 들어 있으면)
var KW_ADMIN_PARTS = ["후파", "임병진", "[조교]"];
function isAdmin(sender) {
    for (var i = 0; i < KW_ADMIN_PARTS.length; i++) {
        if (String(sender).indexOf(KW_ADMIN_PARTS[i]) !== -1) return true;
    }
    return false;
}
''' + KW
rep('\n// 로더가 준 방 목록 (비어 있으면 본체 기본값)\nif (__ROOMS__ && __ROOMS__.length > 0) ROOMS = __ROOMS__;\n',
    '\n' + KW + '\n// 로더가 준 방 목록 (비어 있으면 본체 기본값)\nif (__ROOMS__ && __ROOMS__.length > 0) ROOMS = __ROOMS__;\n')
rep('''return {
    response: response,
    version: BOT_VER,
    rooms: function () { return ROOMS.concat(EXTRA_ROOMS); },''',
'''return {
    response: function (room, msg, sender, isGroupChat, replier, who) {
        try { if (kwCommand(room, msg, sender, replier)) return; } catch (e) { kwLastErr = String(e); }
        return response(room, msg, sender, isGroupChat, replier, who);
    },
    kakao: { joined: kwJoined, left: kwLeft, message: kwMessage, deleted: kwDeleted, status: kwStatusText },
    version: BOT_VER,
    rooms: function () { return ROOMS.concat(EXTRA_ROOMS); },''')
# 본체 버전 뒤에 StarLight 판 고친 횟수 — /오토업데이트 는 버전이 같으면 본체를 바꾸지 않으므로 고칠 때마다 올린다
SL_REV = 11
m = re.search(r'var BOT_VER = "([^"]*)";', s)
rep(m.group(0), 'var BOT_VER = "%ss%d";' % (m.group(1), SL_REV))

# 머리 주석이 끝난 바로 뒤에서 함수를 연다
head_end = s.index(' */\n') + 4
s = s[:head_end] + 'export default function autoBody(__ROOMS__, __PLAT__) {\n' + s[head_end:]

# 남은 폰 전용 코드가 없는지
left = [l for l in s.split('\n')
        if re.search(r'\bjava\.|android\.|JavaAdapter|FileStream\.|BotManager|Api\.replyRoom', l)
        and not l.strip().startswith(('//', '*'))]
assert not left, left

io.open(DST, 'w', encoding='utf-8', newline='').write(s)
print("ok", DST, len(s.split('\n')), "줄")
