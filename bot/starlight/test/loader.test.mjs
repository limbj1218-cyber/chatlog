// StarLight(NeonJS) 로더 시험 — Projects·FileStream·BotManager·Chat·fetch 를 흉내 내고 로더를 진짜 ES 모듈로 불러온다.
// 사용 (저장소 맨 위에서): node bot/starlight/test/loader.test.mjs bot/starlight [루나|토마토|레몬|하늘|사건]
import fs from "fs";
import os from "os";
import path from "path";
import { pathToFileURL } from "url";

const SRC = process.argv[2];
const KIND = process.argv[3] || "루나";
const KEY = { "루나": "luna", "토마토": "tomato", "레몬": "lemon", "하늘": "sky", "사건": "sageon" }[KIND];
const DBFILE = KIND === "사건" ? "Database.json" : KEY + "_Database.json";   // 사건봇은 메신저봇R 때부터 이 이름
const HERE = fs.mkdtempSync(path.join(os.tmpdir(), "starlight-" + KEY + "-"));
const PROJ = path.join(HERE, "proj");
fs.rmSync(PROJ, { recursive: true, force: true });
fs.mkdirSync(path.join(PROJ, "data"), { recursive: true });
fs.writeFileSync(path.join(PROJ, "package.json"), '{"type":"module"}');
fs.copyFileSync(path.join(SRC, KIND + "봇로더.js"), path.join(PROJ, "main.js"));
const BODY_REAL = fs.readFileSync(path.join(SRC, KIND + "봇.js"), "utf8");
// 토마토봇은 2026-12-07 재련을 꺼 두었다(REFINE_ON = false) — 아래 시험은 켠 본체로 돌리고, 끈 상태는 맨 끝 "9." 에서 본다
const BODY = KIND === "토마토" ? BODY_REAL.replace("var REFINE_ON = false;", "var REFINE_ON = true;") : BODY_REAL;
// 토마토봇은 2026-12-08 부터 /랭킹 = 주간 채팅 랭킹, 재련 랭킹은 /제련
const CHATRANK = KIND === "토마토" || KIND === "루나";   // 루나도 같은 날 (2026-12-08)
const RANK = CHATRANK ? "/제련" : "/랭킹";

let ok = 0, bad = 0;
function t(n, c, i) { if (c) ok++; else { bad++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } }

// ── 가짜 StarLight ──
const P = (p) => p;   // 경로는 실제 파일로
globalThis.FileStream = {
    exists: (p) => fs.existsSync(p),
    read: (p) => fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null,
    write: (p, d) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, String(d)); return String(d); },
    remove: (p) => { try { fs.unlinkSync(p); return true; } catch (e) { return false; } },
    createDir: (p) => { fs.mkdirSync(p, { recursive: true }); return true; }
};
const dirObj = (p) => ({ absolutePath: p });
globalThis.Projects = { getSelf: () => ({ directory: dirObj(PROJ.replace(/\\/g, "/")), getDataDirectory: () => dirObj(path.join(PROJ, "data").replace(/\\/g, "/")) }) };
let sent = [], compiled = 0;
globalThis.BotManager = { getCurrentBot: () => ({ send: (r, m) => { sent.push(r + "|" + m); return true; }, compile: () => { compiled++; return true; } }) };
globalThis.Chat = { findRoom: () => null };
const timers = [];
globalThis.setInterval = () => 0;                       // 알림 시계는 시험에서 안 돌린다
const realSetTimeout = setTimeout;
globalThis.setTimeout = (fn, ms) => realSetTimeout(fn, 0);   // 기다림은 바로
let fetchLog = [], remoteBody = BODY, answer = null;
let remoteCore = fs.readFileSync(path.join(SRC, KIND + "봇로더코어.js"), "utf8");
globalThis.fetch = async (url, opt) => {
    opt = opt || {};
    fetchLog.push((opt.method || "GET") + " " + url.split("?")[0]);
    const R = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => body });
    // 로더 코어 (2026-11-17 — 폰의 틀이 받아 쓴다)
    if (decodeURIComponent(url).indexOf("로더코어.js") !== -1) return remoteCore === null ? R(404, "") : R(200, remoteCore);
    if (url.indexOf("raw.githubusercontent.com") !== -1) return remoteBody === null ? R(404, "") : R(200, remoteBody);
    if (opt.method === "PUT") return R(201, "{}");
    if (opt.method === "POST") return R(204, "");
    if (url.indexOf("/ask/a-") !== -1) return answer ? R(200, JSON.stringify(answer)) : R(404, "");
    return R(404, "");
};

let media = [], mediaResult = {};
function room(name) {
    return { name, isGroupChat: () => true, send: (m) => { sent.push(name + "|" + m); return true; },
        sendMedia: (p) => { media.push(name + "|" + p); return Promise.resolve(mediaResult); } };
}
function say(sender, msg, id, rname) {
    sent = [];
    main.onMessage({ room: room(rname || KIND), message: msg, sender: { name: sender, id: id === undefined ? null : id } });
    return sent.join("\n");
}
const flush = () => new Promise((ok) => realSetTimeout(ok, 30));

// ── 1. 처음 설치: 본체가 없으면 깃헙에서 받아 둔다 ──
let main = await import(pathToFileURL(path.join(PROJ, "main.js")).href);
t("처음: 서버에서 받음", fetchLog.some((x) => x.indexOf("raw.githubusercontent.com") !== -1) && fs.existsSync(path.join(PROJ, KEY + "_body.js")));
let info = say("x", "/" + KIND + "로더", "HX");
t("로더 상태: 본체 있음", /본체: \d{4}-\d+\S* ✅ \(서버에서 처음 받음\)/.test(info), info);

// ── 2. 재련·저장 ──
Math.random = () => 0;   // 재련은 늘 성공
let r = say("철수", "재련가즈아", "H1");
t("재련 (0 에서 시작, 2026-11-23)", r.indexOf("철수님, 0 → 1") !== -1, r);
const db = JSON.parse(fs.readFileSync(path.join(PROJ, "data", DBFILE + ""), "utf8"));
t("data 폴더에 저장 + 대화명 키 (StarLight id 는 안 씀)", db.userData["철수"] === 1 && !db.userData["#h:H1"], db.userData);
// 2026-11-16 토마토 방에서 겪은 것: StarLight 는 id 를 앞사람 메시지에서 읽는다 → 이름으로만 사람을 찾는다
r = say("영희", "재련가즈아", "H1");   // 앞사람(철수)의 id 가 섞여 와도
t("앞사람 id 가 와도 본인 기록", r.indexOf("영희님, 0 → 1") !== -1, r);
t("다른 방 무시", say("철수", "재련가즈아", "H1", "다른방") === "");
t("고정 응답 (루나만)", say("x", "퉤", "HX") === (KIND === "루나" ? "루나|후룹" : ""));
// 고정 사진 응답 — 루나 방에서만 (2026-11-17)
media = [];
t("사진 응답: 글은 안 보냄", say("x", "퐁듀는", "HX") === "");
t("사진 응답 (루나만)", media.join() === (KIND === "루나" ? "루나|/sdcard/Download/퐁듀는.jpg" : ""), media);
media = [];
say("x", " 퐁듀는 ", "HX");
t("사진 응답: 앞뒤 공백 무시", media.length === (KIND === "루나" ? 1 : 0), media);
media = [];
say("x", "퐁듀는 귀엽다", "HX"); say("x", "퐁듀", "HX");
t("사진 응답: 다른 말엔 안 보냄", media.length === 0, media);
if (KIND === "루나") {
    mediaResult = { error: "파일 없음" };
    say("x", "퐁듀는", "HX"); await flush();
    t("사진 실패: 안내", sent.join().indexOf("퐁듀는.jpg 를 못 보냈어요") !== -1, sent);
    mediaResult = {};
    r = say("x", "/등록 퐁듀는 아무말", "HX");
    t("사진 이름은 등록 거절", r.indexOf("봇이 이미 쓰는 말이라 등록할 수 없습니다") !== -1, r);
}
if (KIND === "루나" || KIND === "토마토") {   // 물슈노스킬 — 토마토 방도 (2026-12-07)
    // 여러 장을 한 번에 묶어서 (물슈노스킬 → 물슈1~12.jpg, 2026-11-17) — sendMedia 에 경로 목록 하나
    const want = []; for (let i = 1; i <= 12; i++) want.push("/sdcard/Download/물슈" + i + ".jpg");
    let calls = [], res = {}, hold = null;
    const rm = room(KIND);
    rm.sendMedia = (p) => { calls.push(p); return hold ? hold.p : Promise.resolve(res); };
    const sayM = () => { sent = []; main.onMessage({ room: rm, message: "물슈노스킬", sender: { name: "x", id: null } }); };
    sayM(); await flush();
    t("일괄: sendMedia 한 번", calls.length === 1, calls);
    t("일괄: 1~12 순서대로 목록", Array.isArray(calls[0]) && calls[0].join() === want.join(), calls[0]);
    t("일괄: 글은 안 보냄", sent.length === 0, sent);
    // 보내는 동안 또 치면 무시
    calls = []; let done; hold = { p: new Promise((ok) => { done = ok; }) };
    sayM(); sayM();
    t("일괄: 보내는 중엔 다시 쳐도 무시", calls.length === 1, calls);
    done({}); await flush(); hold = null;
    calls = []; sayM(); await flush();
    t("일괄: 다 보낸 뒤엔 다시 됨", calls.length === 1, calls);
    // 몇 장만 실패 / 전부 실패
    res = { sent: 10, failed: 2, error: "2 files failed" };
    sayM(); await flush();
    t("일괄: 일부 실패 안내", sent.join().indexOf("물슈노스킬 사진 12장 중 2장을 못 보냈어요") !== -1, sent);
    res = { sent: 0, failed: 12, error: "None of the 12 files could be prepared" };
    sayM(); await flush();
    t("일괄: 전부 실패 안내", sent.join().indexOf("물슈노스킬 사진 12장을 못 보냈어요") !== -1, sent);
    r = say("x", "/등록 물슈노스킬 아무말", "HX");
    t("여러 장 이름도 등록 거절", r.indexOf("봇이 이미 쓰는 말이라 등록할 수 없습니다") !== -1, r);
}
if (KIND === "루나") {   // 로가 → 로가1~5.jpg 묶음 (2026-12-14, 루나 방만)
    let calls = [];
    const rm = room(KIND);
    rm.sendMedia = (p) => { calls.push(p); return Promise.resolve({}); };
    main.onMessage({ room: rm, message: "로가", sender: { name: "x", id: null } }); await flush();
    const want = []; for (let i = 1; i <= 5; i++) want.push("/sdcard/Download/로가" + i + ".jpg");
    t("로가: 1~5 한 번에", calls.length === 1 && Array.isArray(calls[0]) && calls[0].join() === want.join(), calls);
    r = say("x", "/등록 로가 아무말", "HX");
    t("로가: 등록 거절", r.indexOf("봇이 이미 쓰는 말이라 등록할 수 없습니다") !== -1, r);
}

// ── 2-3. 조용히해 (관리자, 30분 뒤 저절로 풀림, 2026-11-17) ──
{
    const ADM = "멱살잡힌스쳐(후파)";
    r = say("철수", "/조용히해 영희", "H1");
    t("조용히해: 관리자만", r.indexOf("권한이 없습니다") !== -1, r);
    r = say(ADM, "/조용히해 영희", "HA");
    t("조용히해: 걸기", r.indexOf("영희님이 말할 때마다 \"조용히해\"") !== -1 && r.indexOf("30분") !== -1, r);
    r = say("영희", "안녕하세요", "H2");
    t("조용히해: 걸린 사람이 말하면", r === KIND + "|조용히해", r);
    r = say("영희", "재련가즈아", "H2");
    t("조용히해: 말은 평소처럼 처리", r.indexOf(KIND + "|조용히해") === 0 && r.indexOf("영희님,") !== -1, r);
    t("조용히해: 다른 사람은 그대로", say("철수", "안녕", "H1") === "");
    t("조용히해: 다른 방은 그대로", say("영희", "안녕", "H2", "다른방") === "");
    r = say(ADM, "/조용히해", "HA");
    t("조용히해: 목록", r.indexOf("· 영희 — 30분 남음") !== -1, r);
    r = say(ADM, "/조용히해 없는사람", "HA");
    t("조용히해: 모르는 이름", r.indexOf("찾을 수 없어요") !== -1, r);
    r = say(ADM, "/조용히해제_영희", "HA");
    t("조용히해: 풀기 (밑줄)", r.indexOf("영희님의 조용히해를 풀었어요") !== -1, r);
    t("조용히해: 풀린 뒤 조용", say("영희", "안녕", "H2") === "");
    // 30분 뒤 저절로
    say(ADM, "/조용히해_철수", "HA");
    t("조용히해: 다시 걸기", say("철수", "안녕", "H1") === KIND + "|조용히해");
    const realGetTime = Date.prototype.getTime;
    Date.prototype.getTime = function () { return realGetTime.call(this) + 31 * 60000; };
    t("조용히해: 30분 지나면 풀림", say("철수", "안녕", "H1") === "");
    Date.prototype.getTime = realGetTime;
    // 다시 켜도 유지 (데이터 파일)
    say(ADM, "/조용히해 영희", "HA");
    const db2 = JSON.parse(fs.readFileSync(path.join(PROJ, "data", DBFILE + ""), "utf8"));
    t("조용히해: 파일에 저장", db2.shush && db2.shush[KIND] && Object.keys(db2.shush[KIND]).length === 1, db2.shush);
    r = say(ADM, "/조용히해제 전부", "HA");
    t("조용히해: 전부 풀기", r.indexOf("모두 풀었어요 (1명)") !== -1, r);
    // 이름 일부만 써도 (2026-11-17 사용자 요청)
    say("김사과님", "안녕", "HS1"); say("김포도님", "안녕", "HS2");
    r = say(ADM, "/조용히해 사과", "HA");
    t("조용히해: 이름 일부로 걸기", r.indexOf("김사과님님이 말할 때마다") !== -1 && r.indexOf("/조용히해제 김사과님") !== -1, r);
    t("조용히해: 일부로 건 사람이 말하면", say("김사과님", "ㅎㅇ", "HS1") === KIND + "|조용히해");
    t("조용히해: 비슷한 이름은 그대로", say("김포도님", "ㅎㅇ", "HS2") === "");
    r = say(ADM, "/조용히해 김", "HA");
    t("조용히해: 여럿이면 후보 안내", r.indexOf("2명이에요") !== -1 && r.indexOf("· 김사과님") !== -1 && r.indexOf("· 김포도님") !== -1, r);
    t("조용히해: 여럿이면 안 걸림", say("김포도님", "ㅎㅇ", "HS2") === "");
    r = say(ADM, "/조용히해제 김", "HA");
    t("조용히해: 풀 때는 걸린 사람 중에서 찾음", r.indexOf("김사과님님의 조용히해를 풀었어요") !== -1, r);
    r = say(ADM, "/조용히해 없는사람", "HA");
    t("조용히해: 조각도 없으면", r.indexOf("찾을 수 없어요") !== -1, r);
    r = say("x", "/등록_조용히해_아무말", "HX");
    t("조용히해: 그냥 '조용히해' 는 등록 가능한 일반 말", r.indexOf("봇이 이미 쓰는 말") === -1, r);
    say("x", "/삭제_조용히해", "HX");
}

// ── 2-4. 로또 번호 추천 (누구나, 최대 5개, 2026-11-20) ──
{
    const lines = (x) => x.split("\n").filter((l) => /^\S*\d\) /.test(l.replace(KIND + "|", "")));
    r = say("철수", "/로또", "H1");
    t("로또: 몇 개 묻기", r.indexOf("몇 개 추천해 드릴까요") !== -1 && r.indexOf("1~5") !== -1, r);
    t("로또: 다른 사람 숫자는 무시", say("영희", "3", "H2") === "");
    r = say("철수", "3", "H1");
    t("로또: 숫자 답 → 그만큼", r.indexOf("철수님 추천 로또 번호 (3개)") !== -1 && lines(r).length === 3, r);
    t("로또: 한 줄에 6개 (1~45, 두 자리)", /1\) \d\d  \d\d  \d\d  \d\d  \d\d  \d\d/.test(r), r);
    t("로또: 다 답한 뒤 숫자는 그냥 말", say("철수", "2", "H1") === "");
    say("철수", "/로또", "H1");
    r = say("철수", "7개", "H1");
    t("로또: 6 이상이면 다시 묻기", r.indexOf("최대 5개까지") !== -1, r);
    r = say("철수", "5개", "H1");
    t("로또: 다시 물은 뒤 5개", lines(r).length === 5, r);
    r = say("영희", "/로또 2", "H2");
    t("로또: 바로 개수 쓰기", r.indexOf("영희님 추천 로또 번호 (2개)") !== -1 && lines(r).length === 2, r);
    t("로또: 바로 10개는 거절", say("영희", "/로또 10", "H2").indexOf("최대 5개까지") !== -1);
    t("로또: 다른 / 명령 치면 묻기 끝", say("영희", "/랭킹", "H2") !== "" && say("영희", "1", "H2") === "");
    say("영희", "/로또", "H2");
    const realGetTime = Date.prototype.getTime;
    Date.prototype.getTime = function () { return realGetTime.call(this) + 6 * 60000; };
    t("로또: 5분 지나면 숫자는 그냥 말", say("영희", "1", "H2") === "");
    Date.prototype.getTime = realGetTime;
    Math.random = () => 0.999;
    r = say("영희", "/로또 1", "H2");
    t("로또: 큰 수 쪽도 1~45 안", r.indexOf("40  41  42  43  44  45") !== -1, r);
    Math.random = () => 0;
    t("로또: 등록 거절", say("x", "/등록 /로또 아무말", "HX").indexOf("등록할 수 없습니다") !== -1);
    t("로또: 메뉴얼에 안내", say("x", "/메뉴얼", "HX").indexOf("/로또") !== -1);
}

// ── 2-5. 몬스터 이름 바로잡기: 기벳 → 지벳트 (2026-11-22) ──
{
    r = say("x", "지벳트", "HX");
    t("카드: 지벳트", r.indexOf("지벳트 카드") !== -1 && r.indexOf("Lv.116") !== -1, r);
    r = say("x", "기벳", "HX");
    t("카드: 옛 이름 기벳도 찾힘 → 지벳트", r.indexOf("지벳트 카드") !== -1 && r.indexOf("기벳") === -1, r);
    r = say("x", "/경험치 116", "HX");
    t("경험치: 기벳 이름 안 보임", r.indexOf("기벳") === -1, r);
    // 브리즈 → 산들바람 (2026-11-29)
    r = say("x", "/경험치 118", "HX");
    t("경험치: 산들바람 (브리즈 안 보임)", r.indexOf("산들바람") !== -1 && r.indexOf("브리즈") === -1, r);
    const rc1 = say("x", "산들바람", "HX"), rc2 = say("x", "브리즈", "HX");
    t("카드: 옛 이름 브리즈도 산들바람으로", rc1 === rc2 && rc2.indexOf("브리즈") === -1, [rc1, rc2]);
}

// ── 2-6. 확률표는 0 → 1 부터, 파괴·수리 (사건봇도 2026-11-23 부터) ──
{
    r = say("x", "/확률", "HX");
    t("확률: 0 → 1 부터", r.indexOf("0 → 1: [100, 0, 0, 0]") !== -1 && r.indexOf("1 → 2: [50, 50, 0, 0]") !== -1, r);
    t("확률: 14 → 15 까지, 15 는 최고 단계", r.indexOf("14 → 15: [15, 15, 35, 35]") !== -1 && r.indexOf("15 → 16") === -1 && r.indexOf("15재련이 최고 단계") !== -1, r);
    say("민수", "안녕", "HX");
    r = say("후파", "/지정_민수_0", "HX");
    t("지정: 0 도 된다", r.indexOf("0(으)로 바꿨습니다") !== -1, r);
    r = say("후파", "/지정_민수_4", "HX");
    t("지정: 4", r.indexOf("0 → 4(으)로 바꿨습니다") !== -1, r);
    Math.random = () => 0.95;    // 4 → 5 는 [25, 40, 25, 10] → 95 는 파괴
    r = say("민수", "재련가즈아", "HX");
    t("파괴", r.indexOf("장비가 파괴되었습니다") !== -1, r);
    r = say("민수", "재련가즈아", "HX");
    const m = /"([^"]+)" 라고 외쳐주세요/.exec(r);
    t("파괴되면 수리 문구 안내", !!m, r);
    r = say("민수", m ? m[1] : "?", "HX");
    t("수리 + 기회 +1", r.indexOf("수리되어") !== -1 && r.indexOf("남은 기회 2번") !== -1, r);
    Math.random = () => 0;
    r = say("민수", "재련가즈아", "HX");
    t("수리 뒤 재련 (값은 그대로)", r.indexOf("민수님, 4 → 5") !== -1, r);
}

// ── 2-6b. 퐁듀부적 (루나봇만, 2026-12-03) — 외치면 10% 로 부적, 하루 2번 시도, 다음 재련 100% 성공 ──
// 2026-12-07 사용자 요청으로 꺼 두었다 (FONDUE_ON = false). 다시 켜면 아래 if (false) 를 KIND === "루나" 로 되돌릴 것
if (KIND === "루나") {
    t("퐁듀부적: 꺼짐 — 반응 없음", say("다은", "퐁듀부적", "HD") === "" && say("다은", "/퐁듀부적", "HD") === "" &&
        say("다은", "퐁듀는 잘생겼다", "HD") === "" && say("철수", "/퐁듀", "H1") === "" && say("후파", "/퐁듀 20", "HX") === "");
    r = say("x", "/메뉴얼", "HX");
    t("퐁듀부적: 꺼짐 — 메뉴얼에서 빠짐", r.indexOf("퐁듀부적") === -1 && r.indexOf("/퐁듀") === -1 && r.indexOf("수리하면 오늘 재련 기회 +1 🎁\n\n" + (CHATRANK ? "🏆" : "📝")) !== -1, r);
    r = say("후파", "/초기화", "HX");
    t("퐁듀부적: 꺼짐 — /초기화 문구", r.indexOf("재련 횟수가 초기화") !== -1 && r.indexOf("퐁듀") === -1, r);
    t("퐁듀부적: 꺼져도 등록 거절", say("x", "/등록 퐁듀부적 놀자", "HX").indexOf("등록할 수 없습니다") !== -1);
}
if (false) {
    say("다은", "안녕", "HD");
    Math.random = () => 0;
    r = say("다은", "퐁듀부적", "HD");
    t("퐁듀부적: 문구 안내", r.indexOf("\"퐁듀는 잘생겼다\" 라고 외쳐주세요.") !== -1 && r.indexOf("남은 시도 2번") !== -1, r);
    r = say("다은", "/퐁듀부적", "HD");
    t("퐁듀부적: 다시 물어도 같은 문구, 시도는 안 씀", r.indexOf("퐁듀는 잘생겼다") !== -1 && r.indexOf("남은 시도 2번") !== -1, r);
    t("퐁듀부적: 다른 문구는 무반응", say("다은", "존경하는 퐁듀님", "HD") === "");
    Math.random = () => 0.5;
    r = say("다은", " 퐁듀는 잘생겼다 ", "HD");
    t("퐁듀부적: 90% 쪽 → 못 얻음", r.indexOf("얻지 못했습니다") !== -1 && r.indexOf("남은 시도 1번") !== -1, r);
    t("퐁듀부적: 한 문구로 한 번만", say("다은", "퐁듀는 잘생겼다", "HD") === "");
    r = say("다은", "퐁듀부적", "HD");
    t("퐁듀부적: 새 문구", r.indexOf("\"퐁듀니무 아이시떼루\"") !== -1 && r.indexOf("남은 시도 1번") !== -1, r);
    r = say("다은", "퐁듀니무 아이시떼루", "HD");
    t("퐁듀부적: 두 번째도 못 얻음 → 오늘 끝", r.indexOf("얻지 못했습니다") !== -1 && r.indexOf("오늘 시도 끝") !== -1, r);
    r = say("다은", "퐁듀부적", "HD");
    t("퐁듀부적: 하루 2번까지", r.indexOf("오늘 퐁듀부적 시도를 모두 하셨어요") !== -1, r);
    r = say("후파", "/초기화", "HX");
    t("퐁듀부적: /초기화 가 시도 횟수도", r.indexOf("퐁듀부적 시도 횟수") !== -1 &&
        say("다은", "퐁듀부적", "HD").indexOf("남은 시도 2번") !== -1, r);
    say("다은", "퐁듀니무 아이시떼루", "HD");     // 다시 2번 다 써 둔다 (Math.random 0.5 → 늘 이 문구, 못 얻음)
    say("다은", "퐁듀부적", "HD");
    say("다은", "퐁듀니무 아이시떼루", "HD");

    say("영수", "안녕", "HY");
    Math.random = () => 0.099;    // 10% 안
    r = say("영수", "퐁듀부적", "HY");
    r = say("영수", "퐁듀는 잘생겼다", "HY");
    t("퐁듀부적: 10% → 획득", r.indexOf("퐁듀부적을 획득하셨습니다") !== -1, r);
    t("퐁듀부적: 이미 있으면 더 안 줌", say("영수", "퐁듀부적", "HY").indexOf("이미 퐁듀부적을 갖고 계세요") !== -1);
    say("후파", "/지정_영수_4", "HX");
    Math.random = () => 0.95;     // 원래면 파괴
    r = say("영수", "재련가즈아", "HY");
    t("퐁듀부적: 다음 재련 100% 성공", r.indexOf("영수님, 4 → 5 재련에 성공") !== -1 && r.indexOf("퐁듀부적의 힘으로") !== -1, r);
    Math.random = () => 0.5;      // 5 → 6 [25, 40, 25, 10] → 유지
    r = say("영수", "재련가즈아", "HY");
    t("퐁듀부적: 쓰면 사라짐", r.indexOf("재련에 실패하셨네요") !== -1 && r.indexOf("퐁듀부적") === -1, r);
    const dbF = JSON.parse(fs.readFileSync(path.join(PROJ, "data", DBFILE), "utf8"));
    t("퐁듀부적: 파일에 저장", dbF.fondue && dbF.fondue["다은"] && dbF.fondue["다은"].count === 2 && !dbF.fondue["영수"].has, dbF.fondue);
    t("퐁듀부적: 등록 거절", say("x", "/등록 퐁듀부적 놀자", "HX").indexOf("등록할 수 없습니다") !== -1 &&
        say("x", "/등록_존경하는 퐁듀님_놀자", "HX").indexOf("등록할 수 없습니다") !== -1);
    t("퐁듀부적: 메뉴얼", say("x", "/메뉴얼", "HX").indexOf("퐁듀부적") !== -1);
    // /퐁듀 20 → 확률 바꾸기 (관리자)
    t("퐁듀: 지금 확률 (누구나)", say("철수", "/퐁듀", "H1").indexOf("지금 퐁듀부적 확률은 10%") !== -1);
    t("퐁듀: 바꾸기는 관리자만", say("철수", "/퐁듀 50", "H1").indexOf("권한이 없습니다") !== -1);
    r = say("후파", "/퐁듀 20", "HX");
    t("퐁듀: 10% → 20%", r.indexOf("10% → 20% 로 바꿨습니다") !== -1, r);
    t("퐁듀: 잘못된 값", say("후파", "/퐁듀 120", "HX").indexOf("형식: /퐁듀 20") !== -1 &&
        say("후파", "/퐁듀 abc", "HX").indexOf("형식") !== -1);
    t("퐁듀: 밑줄·% 도", say("후파", "/퐁듀_25%", "HX").indexOf("20% → 25%") !== -1);
    say("후파", "/퐁듀 20", "HX");
    say("민지", "안녕", "HM");
    Math.random = () => 0;
    r = say("민지", "퐁듀부적", "HM");
    t("퐁듀: 안내에 확률", r.indexOf("확률 20% · 오늘 남은 시도 2번") !== -1, r);
    Math.random = () => 0.15;     // 10% 였으면 실패, 20% 라서 성공
    r = say("민지", "퐁듀는 잘생겼다", "HM");
    t("퐁듀: 바뀐 확률로 뽑음", r.indexOf("획득하셨습니다") !== -1, r);
    t("퐁듀: 등록 거절", say("x", "/등록 /퐁듀 놀자", "HX").indexOf("등록할 수 없습니다") !== -1);
    // 새 문구 (2026-12-03): "저는 퐁듀님의 노예입니다" · "퐁듀는" (사진 응답과 같은 말)
    say("지호", "안녕", "HJ");
    Math.random = () => 0.7;      // 5개 중 4번째
    r = say("지호", "퐁듀부적", "HJ");
    t("퐁듀: 새 문구 노예", r.indexOf("\"저는 퐁듀님의 노예입니다\"") !== -1, r);
    t("퐁듀: 새 문구 외치기", say("지호", "저는 퐁듀님의 노예입니다", "HJ").indexOf("얻지 못했습니다") !== -1);
    Math.random = () => 0.99;     // 5번째 = 퐁듀는
    r = say("지호", "퐁듀부적", "HJ");
    t("퐁듀: 새 문구 퐁듀는", r.indexOf("\"퐁듀는\" 라고") !== -1, r);
    media = [];
    r = say("지호", "퐁듀는", "HJ");
    t("퐁듀: 받은 사람의 퐁듀는 → 부적 뽑기 + 사진", r.indexOf("얻지 못했습니다") !== -1 && media.length === 1, [r, media]);
    media = [];
    say("지호", "퐁듀는", "HJ");
    t("퐁듀: 그 밖의 퐁듀는 → 사진 그대로", media.length === 1, media);
    Math.random = () => 0;
    t("퐁듀: 저장", JSON.parse(fs.readFileSync(path.join(PROJ, "data", DBFILE), "utf8")).fonduePct["루나"] === 20);
    // 다음 날이면 다시 2번
    const RealDateF = Date;
    globalThis.Date = class extends RealDateF {
        constructor(...a) { if (a.length) super(...a); else super(RealDateF.now() + 30 * 3600000); }
        static now() { return RealDateF.now() + 30 * 3600000; }
    };
    r = say("다은", "퐁듀부적", "HD");
    globalThis.Date = RealDateF;
    t("퐁듀부적: 다음 날 다시 2번", r.indexOf("남은 시도 2번") !== -1, r);
    Math.random = () => 0;
}
if (KIND !== "루나") {
    t("퐁듀부적: 루나봇에만", say("x", "퐁듀부적", "HX") === "" && say("후파", "/퐁듀 20", "HX") === "" && say("후파", "/퐁듀", "HX") === "");
}
// ── 2-6c. 카앙부적 (토마토봇만, 2026-12-03 — 퐁듀부적과 같고 문구만 카앙, "퐁듀는" 같은 문구는 없음) ──
// 2026-12-04 사용자 요청으로 꺼 두었다 (FONDUE_ON = false). 다시 켜면 아래 if (false) 를 KIND === "토마토" 로 되돌릴 것
if (KIND === "토마토") {
    t("카앙부적: 꺼짐 — 반응 없음", say("다은", "카앙부적", "HD") === "" && say("다은", "/카앙부적", "HD") === "" &&
        say("다은", "카앙은 잘생겼다", "HD") === "" && say("철수", "/카앙", "H1") === "" && say("후파", "/카앙 20", "HX") === "");
    r = say("x", "/메뉴얼", "HX");
    t("카앙부적: 꺼짐 — 메뉴얼에서 빠짐", r.indexOf("카앙") === -1 && r.indexOf("📝 명령어 등록") !== -1 && r.indexOf("수리하면 오늘 재련 기회 +1 🎁\n\n" + (CHATRANK ? "🏆" : "📝")) !== -1, r);
    r = say("후파", "/초기화", "HX");
    t("카앙부적: 꺼짐 — /초기화 문구", r.indexOf("재련 횟수가 초기화") !== -1 && r.indexOf("카앙") === -1, r);
    t("카앙부적: 꺼져도 등록 거절", say("x", "/등록 카앙부적 놀자", "HX").indexOf("등록할 수 없습니다") !== -1);
}
if (false) {
    say("다은", "안녕", "HD");
    Math.random = () => 0;
    r = say("다은", "카앙부적", "HD");
    t("카앙부적: 문구 안내", r.indexOf("\"카앙은 잘생겼다\" 라고 외쳐주세요.") !== -1 && r.indexOf("확률 10% · 오늘 남은 시도 2번") !== -1, r);
    Math.random = () => 0.5;
    r = say("다은", "카앙은 잘생겼다", "HD");
    t("카앙부적: 못 얻음", r.indexOf("카앙님께 닿지 않았어요") !== -1 && r.indexOf("남은 시도 1번") !== -1, r);
    r = say("다은", "/카앙부적", "HD");
    t("카앙부적: 새 문구 (4개 중 3번째)", r.indexOf("\"카앙니무 아이시떼루\"") !== -1, r);
    Math.random = () => 0.99;
    say("다은", "카앙니무 아이시떼루", "HD");
    t("카앙부적: 하루 2번", say("다은", "카앙부적", "HD").indexOf("오늘 카앙부적 시도를 모두 하셨어요") !== -1);
    r = say("후파", "/초기화", "HX");
    t("카앙부적: /초기화 가 시도 횟수도", r.indexOf("카앙부적 시도 횟수") !== -1 && say("다은", "카앙부적", "HD").indexOf("남은 시도 2번") !== -1, r);
    t("카앙: 지금 확률", say("철수", "/카앙", "H1").indexOf("지금 카앙부적 확률은 10%") !== -1);
    t("카앙: 바꾸기는 관리자만", say("철수", "/카앙 50", "H1").indexOf("권한이 없습니다") !== -1);
    t("카앙: 10% → 20%", say("후파", "/카앙 20", "HX").indexOf("10% → 20% 로 바꿨습니다") !== -1);
    say("영수", "안녕", "HY");
    Math.random = () => 0.7;     // 0.7 × 4 = 2.8 → 3번째(아이시떼루)
    say("영수", "카앙부적", "HY");
    Math.random = () => 0.15;    // 20% 안
    r = say("영수", "카앙니무 아이시떼루", "HY");
    t("카앙부적: 20% → 획득", r.indexOf("카앙부적을 획득하셨습니다") !== -1, r);
    say("후파", "/지정_영수_4", "HX");
    Math.random = () => 0.95;
    r = say("영수", "재련가즈아", "HY");
    t("카앙부적: 다음 재련 100% 성공", r.indexOf("영수님, 4 → 5 재련에 성공") !== -1 && r.indexOf("카앙부적의 힘으로") !== -1, r);
    Math.random = () => 0.999;
    r = say("지호", "카앙부적", "HJ");
    t("카앙부적: 퐁듀는 같은 문구 없음 (4번째가 마지막)", r.indexOf("\"저는 카앙님의 노예입니다\"") !== -1, r);
    t("카앙부적: 등록 거절", say("x", "/등록 카앙부적 놀자", "HX").indexOf("등록할 수 없습니다") !== -1 &&
        say("x", "/등록_존경하는 카앙님_놀자", "HX").indexOf("등록할 수 없습니다") !== -1);
    t("카앙부적: 메뉴얼", say("x", "/메뉴얼", "HX").indexOf("카앙부적") !== -1);
    t("카앙부적: 퐁듀부적은 없음", say("x", "퐁듀부적", "HX") === "");
    say("후파", "/카앙 10", "HX");
    Math.random = () => 0;
} else {
    t("카앙부적: 토마토봇에만", say("x", "카앙부적", "HX") === "" && say("후파", "/카앙 20", "HX") === "");
}

// ── 2-7. 확률업 이벤트 (2026-11-26) — 원래 성공 확률의 N% 만큼, 몇 시까지 묻기 ──
{
    t("확률업: 관리자만", say("철수", "/확률업 20", "H1").indexOf("권한이 없습니다") !== -1);
    r = say("후파", "/확률업 20", "HX");
    t("확률업: 몇 시까지 묻기", r.indexOf("몇 시까지 적용할까요") !== -1, r);
    t("확률업: 다른 사람의 시각 답은 무시", say("철수", "3시간", "H1").indexOf("🎉") === -1);
    r = say("후파", "3시간", "HX");
    t("확률업: 시작 (25% → 30%, 유지 40% → 35%)", r.indexOf("원래의 20% 만큼") !== -1 && r.indexOf("25% → 30%") !== -1 && r.indexOf("40% → 35%") !== -1, r);
    r = say("x", "/확률", "HX");
    t("확률업: /확률 에 올라간 표", r.indexOf("확률업 이벤트 중") !== -1 && r.indexOf("4 → 5: [30, 35, 25, 10]") !== -1 &&
        r.indexOf("0 → 1: [100, 0, 0, 0]") !== -1 && r.indexOf("2 → 3: [39.6, 60.4, 0, 0]") !== -1, r);
    t("확률업: 유지가 모자라면 하락에서 (14 → 15)", r.indexOf("14 → 15: [18, 12, 35, 35]") !== -1, r);
    say("보람", "안녕", "HB");
    say("후파", "/지정_보람_4", "HX");
    Math.random = () => 0.29;     // 원래면 유지(25 이상), 확률업이면 성공(30 미만)
    r = say("보람", "재련가즈아", "HB");
    t("확률업: 재련에 적용", r.indexOf("보람님, 4 → 5 재련에 성공") !== -1, r);
    Math.random = () => 0;
    t("확률업: 상태 보기", say("후파", "/확률업", "HX").indexOf("확률업 이벤트 중: 원래의 20%") !== -1);
    r = say("후파", "/확률업 0", "HX");
    t("확률업: 끝내기", r.indexOf("재련이벤트가 종료되었습니다") !== -1, r);
    t("확률업: 끝나면 원래 표", say("x", "/확률", "HX").indexOf("확률업 이벤트 중") === -1);
    // 한 번에 쓰기 + 시간이 지나면 저절로 끝 (시계를 6시간 앞당겨 본다)
    r = say("후파", "/확률업 50 오후 11시", "HX");
    t("확률업: 한 번에 (오후 11시)", r.indexOf("원래의 50% 만큼") !== -1 && /오후 11:00까지/.test(r), r);
    t("확률업: 못 알아들은 시각", say("후파", "/확률업 20 언젠가", "HX").indexOf("시각을 못 알아들었어요") !== -1);
    t("확률업: 잘못된 숫자", say("후파", "/확률업 abc", "HX").indexOf("형식: /확률업 20") !== -1);
    r = say("후파", "/확률업 10", "HX");
    say("후파", "/랭킹", "HX");                 // 다른 명령을 치면 묻기를 그만둔다
    t("확률업: 다른 명령이면 묻기 끝", say("후파", "2시간", "HX").indexOf("원래의 10%") === -1);
    const RealDate = Date;
    globalThis.Date = class extends RealDate {
        constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + 30 * 3600000); }
        static now() { return RealDate.now() + 30 * 3600000; }
    };
    r = say("x", "안녕", "HX");
    globalThis.Date = RealDate;
    t("확률업: 시간이 지나면 한 번 종료 안내", r.indexOf("재련이벤트가 종료되었습니다") !== -1, r);
    t("확률업: 종료 안내는 한 번만", say("x", "안녕", "HX").indexOf("종료") === -1);
    t("확률업: /등록 거절", say("x", "/등록 /확률업 놀자", "HX").indexOf("놀자") === -1 || say("x", "/확률업 놀자", "HX").indexOf("놀자") === -1);
}

// ── 3. /내정보 — hash 값은 안 보인다 ──
r = say("영희", "/내정보", "SECRET-HASH-123");
t("내정보: 받지만 안 씀", r.indexOf("받음 (값은 비공개) — 쓰지 않음") !== -1 && r.indexOf("SECRET") === -1, r);
t("내정보: 디버그 방처럼 id 없음", say("영희", "/내정보", null).indexOf("hash: 없음") !== -1);

// ── 4. 업데이트 ──
t("관리자 아니면 무시", say("철수", "/" + KIND + "업데이트", "H1") === "");
remoteBody = BODY.replace(/var BOT_VER = "[^"]*";/, 'var BOT_VER = "9999-1";');
say("멱살잡힌스쳐(후파)", "/" + KIND + "업데이트", "HA");
await flush(); await flush();
t("업데이트: 안내", sent.join().indexOf("본체 9999-1") !== -1, sent);
t("업데이트: 본체 파일 바뀜 + 옛 본체 남김", fs.readFileSync(path.join(PROJ, KEY + "_body.js"), "utf8").indexOf('"9999-1"') !== -1 &&
    fs.existsSync(path.join(PROJ, KEY + "_body_prev.js")));
t("업데이트: 다시 컴파일 부름", compiled === 1, compiled);
t("업데이트: 시험 파일 지움", fs.readdirSync(PROJ).filter((f) => f.indexOf("_test_") !== -1).length === 0);
// 깨진 본체는 받지 않는다
remoteBody = BODY.replace("function refine(", "function refine((") ;
say("멱살잡힌스쳐(후파)", "/" + KIND + "업데이트", "HA");
await flush(); await flush();
t("깨진 본체: 실패 안내", sent.join().indexOf("업데이트 실패") !== -1, sent);
t("깨진 본체: 파일 그대로", fs.readFileSync(path.join(PROJ, KEY + "_body.js"), "utf8").indexOf('"9999-1"') !== -1);
t("깨진 본체: 컴파일 안 부름", compiled === 1);
remoteBody = null;
say("멱살잡힌스쳐(후파)", "/" + KIND + "업데이트", "HA");
await flush(); await flush();
t("서버 안 됨: 실패 안내", sent.join().indexOf("서버 응답 404") !== -1, sent);

// ── 5. 옛 데이터 가져오기 ──
const OLD = path.join(HERE, "old").replace(/\\/g, "/");
fs.rmSync(OLD, { recursive: true, force: true }); fs.mkdirSync(OLD);
fs.writeFileSync(OLD + "/" + DBFILE + "", JSON.stringify({ userData: { "#h:H9": 7, "#h:H8": 3, "#h:H7": 4 }, roomUsers: { [KIND]: ["#h:H9"] }, people: { "#h:H9": { name: "옛사람", last: "옛사람" }, "#h:H8": { name: "엑시아", last: "후파", at: 2 }, "#h:H7": { name: "후파", last: "착한생각", at: 1 } } }));
fs.writeFileSync(OLD + "/claude_token.txt", "ghp_test");
t("가져오기: 관리자만", say("철수", "/" + KIND + "가져오기 " + OLD, "H1") === "");
r = say("멱살잡힌스쳐(후파)", "/" + KIND + "가져오기 " + OLD, "HA");
await flush();
t("가져오기: 두 파일", r.indexOf(DBFILE + ": 가져옴 ✅") !== -1 && r.indexOf("claude_token.txt: 가져옴 ✅") !== -1, r);
t("가져오기: 지금 것 .bak", fs.existsSync(path.join(PROJ, "data", DBFILE + ".bak")));
t("가져오기: 다시 컴파일", compiled === 2);
// 다시 컴파일된 것처럼 새로 불러오면 옛 기록이 보인다
main = await import(pathToFileURL(path.join(PROJ, "main.js")).href + "?v=2");
r = say("x", RANK, "HX");
t("가져온 기록이 랭킹에", r.indexOf("옛사람: 7재련") !== -1, r);
// 잘못된 id 로 최근 대화명(last)이 엉킨 기록이어도 최초 대화명으로 제 기록을 찾는다
r = say("후파", "재련가즈아", "H8");
t("엉킨 기록: 후파는 후파 것", r.indexOf("후파님, 4 → 5") !== -1, r);
r = say("엑시아", "재련가즈아", "H7");
t("엉킨 기록: 엑시아는 엑시아 것", r.indexOf("엑시아님, 3 → 4") !== -1, r);

// ── 6. 클로드 답변 (fetch 로 백그라운드) ──
say("멱살잡힌스쳐(후파)", "..", "HA");
answer = { ok: true, answer: "저녁은 김치찌개!" };
fetchLog = [];
r = say("철수", ".저녁 뭐 먹지?", "H1");
t("클로드: 생각 중", r.indexOf("생각 중이에요") !== -1, r);
for (let i = 0; i < 10; i++) await flush();
t("클로드: 질문 올리고 깨우고 읽기", fetchLog.some((x) => x.indexOf("PUT") === 0) && fetchLog.some((x) => x.indexOf("POST") === 0) && fetchLog.some((x) => x.indexOf("/ask/a-") !== -1), fetchLog);
t("클로드: 답 보냄", sent.join().indexOf("저녁은 김치찌개!") !== -1, sent);

// ── 7. 오류가 밖으로 안 나간다 ──
let threw = false;
try { main.onMessage({ room: null, message: "/x", sender: null }); } catch (e) { threw = true; }
t("이상한 이벤트도 안 터짐", !threw);

// ── 8. 카톡 DB 회원 ID 로 사람 구분 — 대화명을 바꿔도 같은 사람 (2026-11-17) ──
{
    const dbMsgs = [];   // 카톡 DB 에 적힌 메시지 (가짜)
    globalThis.KakaoDB = { isConnected: true, getMessages: (roomId) => roomId === "123" ? dbMsgs.slice(-15) : [] };
    const kroom = { name: KIND, id: "123", isGroupChat: () => true, send: (m) => { sent.push(KIND + "|" + m); return true; } };
    const ksay = (name, msg, kid, wrongId) => {
        dbMsgs.push({ text: msg, senderId: kid, sender: { name }, isMine: false });
        sent = [];
        main.onMessage({ room: kroom, message: msg, sender: { name, id: wrongId || "앞사람" } });
        return sent.join("\n");
    };
    Math.random = () => 0;
    let r1 = ksay("영수", "재련가즈아", "5001");
    t("회원 ID: 처음 재련", r1.indexOf("영수님, 0 → 1") !== -1, r1);
    let r2 = ksay("영수바꿈", "재련가즈아", "5001");
    t("회원 ID: 대화명 바꿔도 이어짐 (표시는 처음 이름)", r2.indexOf("영수님, 1 → 2") !== -1, r2);
    let r3 = ksay("영수바꿈", "재련가즈아", "5001");
    t("회원 ID: 하루 횟수도 같은 사람", r3.indexOf("모두 사용") !== -1, r3);
    let r4 = ksay("옛사람", "재련가즈아", "5002");
    t("회원 ID: 옛 기록(#h:) 이어받음", r4.indexOf("옛사람님, 7 → 8") !== -1, r4);
    let r5 = ksay("영희", "재련가즈아", "5003", "5001");
    t("회원 ID: 알림 id 가 앞사람 것이어도 본인", r5.indexOf("영희님,") !== -1 && r5.indexOf("영수") === -1, r5);
    const saved = JSON.parse(fs.readFileSync(path.join(PROJ, "data", DBFILE), "utf8"));
    t("회원 ID 키로 저장", saved.userData["#h:k5001"] === 2 && !saved.userData["#h:H9"] && saved.userData["#h:k5002"] === 8, saved.userData);
    let info2 = say("영수바꿈", "/내정보", "X");
    t("/내정보: 회원 ID 값은 안 보임", info2.indexOf("5001") === -1);
    // 카톡 DB 가 아직 그 메시지를 못 적었으면 대화명으로 (같은 대화명의 회원 ID 사람에게 붙는다)
    sent = [];
    main.onMessage({ room: kroom, message: RANK, sender: { name: "영수바꿈", id: "x" } });
    t("DB 에 없을 때도 랭킹은 그대로", sent.join().indexOf("영수: 2재련") !== -1, sent);
    delete globalThis.KakaoDB;
}

// ── 9. 틀 + 로더 코어 (2026-11-17) — 로더를 고쳐도 폰에 다시 붙여넣지 않게 ──
{
    const CORE = path.join(PROJ, KEY + "_core.js"), CPREV = path.join(PROJ, KEY + "_core_prev.js");
    const ADMIN = "멱살잡힌스쳐(후파)";
    const coreSrc = remoteCore;
    remoteBody = BODY;
    t("틀: 코어를 받아 둠", fs.existsSync(CORE) && fs.readFileSync(CORE, "utf8") === coreSrc);
    let s1 = say("x", "/" + KIND + "로더", "HX");
    t("로더 상태: 틀·코어 버전", s1.indexOf("로더 core-") !== -1 && s1.indexOf("틀 틀-") !== -1, s1);
    // 코어가 그대로면 코어 안내 없음
    let c0 = compiled;
    say(ADMIN, "/" + KIND + "업데이트", "HA"); await flush(); await flush();
    t("업데이트: 코어 그대로면 말 없음", sent.join().indexOf("로더 코어") === -1 && compiled === c0 + 1, sent);
    // 새 코어 — 본체와 같이 바뀐다
    remoteCore = coreSrc.replace(/const LOADER_VER = "[^"]*";/, 'const LOADER_VER = "core-9999-1";');
    say(ADMIN, "/" + KIND + "업데이트", "HA"); await flush(); await flush();
    t("새 코어: 안내", sent.join().indexOf("로더 코어도 core-9999-1 로 바꿨어요") !== -1, sent);
    t("새 코어: 파일 바뀜 + 옛 코어 남김", fs.readFileSync(CORE, "utf8").indexOf("core-9999-1") !== -1 &&
        fs.readFileSync(CPREV, "utf8") === coreSrc);
    t("새 코어: 시험 파일 지움", fs.readdirSync(PROJ).filter((f) => f.indexOf("_test_") !== -1).length === 0);
    // 깨진 코어는 받지 않고, 본체 업데이트는 그대로 한다
    remoteCore = coreSrc.replace("function loaderInfo(", "function loaderInfo((");
    c0 = compiled;
    say(ADMIN, "/" + KIND + "업데이트", "HA"); await flush(); await flush();
    t("깨진 코어: 못 받았다고 안내 + 본체는 받음", sent.join().indexOf("로더 코어는 못 받았어요") !== -1 &&
        sent.join().indexOf("다시 불러올게요") !== -1 && compiled === c0 + 1, sent);
    t("깨진 코어: 파일 그대로", fs.readFileSync(CORE, "utf8").indexOf("core-9999-1") !== -1);
    // 본체는 못 받아도 새 코어는 받았으면 다시 컴파일한다
    remoteCore = coreSrc; remoteBody = null; c0 = compiled;
    say(ADMIN, "/" + KIND + "업데이트", "HA"); await flush(); await flush();
    t("본체 실패 + 새 코어: 다시 컴파일", sent.join().indexOf("업데이트 실패") !== -1 && compiled === c0 + 1, sent);
    remoteBody = BODY;

    // 다시 컴파일된 것처럼 — node 는 같은 주소의 모듈을 다시 읽지 않으므로 프로젝트를 새 폴더로 옮겨 불러온다
    let PJ = PROJ, gen = 0;
    const fresh = async (mainName) => {
        const next = path.join(HERE, "proj" + (++gen));
        fs.cpSync(PJ, next, { recursive: true });
        PJ = next;
        globalThis.Projects = { getSelf: () => ({ directory: dirObj(PJ.replace(/\\/g, "/")), getDataDirectory: () => dirObj(path.join(PJ, "data").replace(/\\/g, "/")) }) };
        return import(pathToFileURL(path.join(PJ, mainName || "main.js")).href);
    };
    const pj = (f) => path.join(PJ, f);
    // 코어 파일이 깨지면 이전 코어로 돈다
    fs.writeFileSync(CORE, "export default async function loaderCore(CFG) { throw new Error('고장'); }");
    main = await fresh();
    let s2 = say("x", "/" + KIND + "로더", "HX");
    t("깨진 코어: 이전 코어로", s2.indexOf("이전 코어 (새 코어 오류로)") !== -1, s2);
    Math.random = () => 0;
    t("이전 코어로도 재련", say("새사람", "재련가즈아", "Z").indexOf("새사람님,") !== -1);

    // 둘 다 깨지면 틀이 직접 상태·다시 받기만 한다
    fs.writeFileSync(pj(KEY + "_core_prev.js"), "export default async function loaderCore(CFG) { throw new Error('고장2'); }");
    main = await fresh();
    let s3 = say("x", "/" + KIND + "로더", "HX");
    t("코어 없음: 틀이 상태 안내", s3.indexOf("로더 코어: 없음") !== -1 && s3.indexOf("고장2") !== -1, s3);
    t("코어 없음: 다른 말은 조용", say("x", "재련가즈아", "HX") === "");
    t("코어 없음: 관리자 아니면 무시", say("철수", "/" + KIND + "업데이트", "H1") === "");
    c0 = compiled;
    say(ADMIN, "/" + KIND + "업데이트", "HA"); await flush(); await flush();
    t("코어 없음: 관리자가 다시 받기", sent.join().indexOf("로더 코어를 다시 받았어요") !== -1 &&
        fs.readFileSync(pj(KEY + "_core.js"), "utf8") === coreSrc && compiled === c0 + 1, sent);
    main = await fresh();
    t("다시 받은 코어로 동작", say("x", "/" + KIND + "로더", "HX").indexOf("본체: ") !== -1);
    let threw2 = false;
    try { main.onKakaoMessage(null); main.onKakaoMemberJoined(undefined); } catch (e) { threw2 = true; }
    t("틀: 카톡 DB 이벤트 이상해도 안 터짐", !threw2);

    // 틀의 SETTINGS 가 코어 기본값보다 먼저
    const stub = fs.readFileSync(pj("main.js"), "utf8");
    t("틀: SETTINGS 자리", stub.indexOf("const SETTINGS = {\n};") !== -1);
    fs.writeFileSync(pj("main6.js"), stub.replace("const SETTINGS = {\n};", 'const SETTINGS = {\n    MY_ROOMS: ["다른방"],\n};'));
    main = await fresh("main6.js");
    t("틀 설정: 방을 바꾸면 그 방에서만", say("새사람2", "재련가즈아", "Z", "다른방").indexOf("새사람2님,") !== -1 &&
        say("새사람3", "재련가즈아", "Z") === "");

    // 하늘봇: 시작 랭킹(78명) — 랭킹 이름 3명이 이 방에서 말하면 조용히 깔린다 (2026-11-17)
    if (KIND === "하늘") {
        main = await fresh();
        say("몰랑/스나", "안녕", "T1");
        let rk = say("리/아", "ㅎㅇ", "T2");
        // (앞 시험에서 "후파" 가 이미 말해서 여기선 두 명만 더 말해도 3명이 된다)
        rk = say("날개구름", "ㅎㅇ", "T3");
        t("하늘 랭킹: 방에는 아무 말 안 함", rk === "", rk);
        rk = say("x", "/랭킹", "HX");
        t("하늘 랭킹: 1등 몰랑/스나 15", /1\S*\s*몰랑\/스나: 15/.test(rk) || rk.indexOf("몰랑/스나: 15") !== -1, rk);
        t("하늘 랭킹: 10·8·7 단계도", rk.indexOf("무소유의김사장/상인: 10") !== -1 && rk.indexOf("날개구름: 8") !== -1 && rk.indexOf("꾸동/뀨동: 7") !== -1, rk);
        t("하늘 랭킹: 순서", rk.indexOf("몰랑/스나") < rk.indexOf("무소유의김사장/상인") && rk.indexOf("무소유의김사장/상인") < rk.indexOf("날개구름"), rk);
        rk = say("몰랑/스나", "재련가즈아", "T1");
        t("하늘 랭킹: 15 는 최고 단계라 더 못 올림", rk.indexOf("15") !== -1, rk);
        rk = say("날개구름", "재련가즈아", "T3");
        t("하늘 랭킹: 이어서 재련 (8 → 9)", rk.indexOf("8 → 9") !== -1, rk);
    }
}

// ── 주간 채팅 랭킹 (2026-12-08 사용자: /랭킹 = 지난주 1·2·3등 + 이번 주 현재 1위, 재련 랭킹은 /제련 — 토마토, 같은 날 루나도) ──
async function chatRankTests(refineOn) {
    const RealDateW = Date;
    let shift = 0;
    globalThis.Date = class extends RealDateW {
        constructor(...a) { if (a.length) super(...a); else super(RealDateW.now() + shift); }
        static now() { return RealDateW.now() + shift; }
    };
    const KSTW = 9 * 3600000, DAYW = 86400000;
    const nowK = RealDateW.now() + KSTW, dow = new RealDateW(nowK).getUTCDay();
    const monK = Math.floor(nowK / DAYW) * DAYW - ((dow + 6) % 7) * DAYW;      // 이번 주 월요일 0시 (한국 시간 눈금)
    shift = monK + 14 * DAYW + 3600000 - nowK;                                 // 두 주 뒤 월요일 새벽 1시 — 새 주로 시작
    const talk = (n, who, id) => { for (let i = 0; i < n; i++) say(who, "말 " + i, id); };
    const TT = KIND === "토마토" ? "떠든 사람" : "채팅 랭킹";              // 토마토는 2026-12-14 부터 "지난주 떠든 사람"
    r = say("랭가", "/랭킹", "W1");
    t("채팅 랭킹: 앞 시험 때 한 말은 그 주 순위로 (두 주 전이라 날짜로)", r.indexOf(" (월) 주 " + TT + " (") !== -1 && r.indexOf("🥇 1등 ") !== -1, r);
    t("채팅 랭킹: 이번 주 아직 없음", r.indexOf("📊 이번 주는 아직 채팅이 없어요.") !== -1, r);
    talk(12, "랭가", "W1"); talk(8, "랭나", "W2"); talk(8, "랭다", "W3"); talk(3, "랭라", "W4");
    for (let i = 0; i < 5; i++) say("랭라", "/메뉴얼", "W4");                 // "/" 명령은 안 센다
    r = say("랭라", "/랭킹", "W4");
    t("채팅 랭킹: 이번 주는 1위만", r.indexOf("📊 이번 주 현재 1위는 랭가님입니다 (12개)") !== -1 && r.indexOf("랭나") === -1 && r.indexOf("등 랭가") === -1, r);
    talk(9, "랭라", "W4");                                                     // 랭라 12개 — 1위가 둘
    r = say("랭라", "/랭킹", "W4");
    t("채팅 랭킹: 1위가 여럿이면 함께 (/ 명령은 안 셈)", r.indexOf("현재 1위는 랭가님·랭라님입니다 (12개)") !== -1, r);
    talk(1, "랭라", "W4");
    // 다음 주 — 지난주 1·2·3등을 보여주고 이번 주는 1위만
    shift += 7 * DAYW;
    say("랭다", "안녕", "W3"); say("랭다", "또", "W3");
    r = say("랭다", "/랭킹", "W3");
    const mon = new RealDateW(monK + 14 * DAYW), sun = new RealDateW(monK + 20 * DAYW);
    const md = (d) => (d.getUTCMonth() + 1) + "/" + d.getUTCDate();
    t("채팅 랭킹: 지난주 머리글 (월 ~ 일)", r.indexOf("🏆 지난주 " + TT + " (" + md(mon) + " ~ " + md(sun) + ")") !== -1, r);
    t("채팅 랭킹: 지난주 1·2·3등 (같은 개수는 같은 등수)", r.indexOf("🥇 1등 랭라 — 13개\n🥈 2등 랭가 — 12개\n🥉 3등 랭나 — 8개\n🥉 3등 랭다 — 8개") !== -1, r);
    t("채팅 랭킹: 이번 주 현재 1위", r.indexOf("📊 이번 주 현재 1위는 랭다님입니다 (2개)") !== -1, r);
    // 한 주를 건너뛰면 날짜로 보여준다
    shift += 14 * DAYW;
    r = say("랭다", "/랭킹", "W3");
    t("채팅 랭킹: 지난주가 비었으면 그 전 주를 날짜로", r.indexOf("🏆 " + md(new RealDateW(monK + 21 * DAYW)) + " (월) 주 " + TT) !== -1 && r.indexOf("🥇 1등 랭다 — 2개") !== -1, r);
    r = say("랭다", "/제련", "W3");
    if (refineOn) t("채팅 랭킹: /제련 = 재련 랭킹", r.indexOf("[재련 랭킹]") !== -1 || r.indexOf("현재 재련 기록이 없습니다") !== -1, r);
    else t("채팅 랭킹: /제련 은 재련 꺼짐이라 무반응", r === "", r);
    // 월요일 오전 10시 자동 안내 (토마토만, 2026-12-14 사용자)
    if (KIND === "토마토") {
        const RM = "토마토";
        const ann = () => sent.filter((x) => x.indexOf("🏆 지난주 떠든 사람") !== -1);
        shift += 7 * DAYW;                                                   // 다음 주 월요일 새벽 1시
        talk(4, "랭가", "W1"); talk(2, "랭나", "W2");
        shift += 7 * DAYW + 8 * 3600000;                                     // 그다음 월요일 오전 9시
        sent.length = 0;
        say("랭다", "아침", "W3");
        t("자동 안내: 10시 전엔 안 보냄", ann().length === 0, sent);
        shift += 3600000 + 30000;                                            // 오전 10시 0분 30초
        say("랭다", "열시", "W3");
        t("자동 안내: 월요일 10시에 지난주 떠든 사람", ann().length === 1 && ann()[0].indexOf(RM + "|🏆 지난주 떠든 사람 (") === 0 &&
            ann()[0].indexOf("🥇 1등 랭가 — 4개\n🥈 2등 랭나 — 2개") !== -1 && ann()[0].indexOf("이번 주 현재 1위는") === -1, sent);
        shift += 5 * 60000;
        say("랭다", "또", "W3");
        t("자동 안내: 한 주에 한 번만", ann().length === 0, sent);                  // say 가 sent 를 비우므로 이번 말에 또 보냈는지만 본다
        r = say("랭다", "/랭킹", "W3");
        t("자동 안내 뒤에도 /랭킹 그대로", r.indexOf("🏆 지난주 떠든 사람 (") !== -1 && r.indexOf("🥇 1등 랭가 — 4개") !== -1, r);
        // 다음 주는 11시 넘어서 깨면 건너뛴다
        talk(3, "랭라", "W4");
        shift += 7 * DAYW + 2 * 3600000;                                     // 다음 월요일 낮 12시
        sent.length = 0;
        say("랭다", "점심", "W3");
        t("자동 안내: 11시 넘으면 그 주는 건너뜀", ann().length === 0, sent);
        // 지난주에 아무도 말하지 않았으면 안 보냄
        shift += 7 * DAYW - 2 * 3600000 + 60000;                             // 다음 월요일 10시 1분 (지난주엔 "점심" 한 마디뿐 — 아래에서 확인)
        say("랭다", "x", "W3");
        t("자동 안내: 지난주 말이 있으면 보냄 (랭다 1개)", ann().length === 1 && ann()[0].indexOf("🥇 1등 랭다 — 1개") !== -1, sent);
        shift += 14 * DAYW;                                                  // 두 주 뒤 월요일 10시 1분 — 바로 지난주엔 말 없음
        sent.length = 0;
        say("랭다", "y", "W3");
        t("자동 안내: 지난주가 비었으면 안 보냄", ann().length === 0, sent);
    }
    globalThis.Date = RealDateW;
}
if (KIND === "루나") await chatRankTests(true);

// ── 보스타이머 (2026-12-14 사용자, 루나·토마토 — 방별로 따로): /이름 시간 → 5분 전·2분 전 [보스] 알림 ──
if (KIND === "루나" || KIND === "토마토") {
    const RealDateB = Date;
    let shift = 100 * 86400000;                       // 앞 시험(채팅 랭킹)이 시계를 몇 주 앞으로 돌려 놓아서 그보다 뒤에서
    globalThis.Date = class extends RealDateB {
        constructor(...a) { if (a.length) super(...a); else super(RealDateB.now() + shift); }
        static now() { return RealDateB.now() + shift; }
    };
    const M = 60000;
    const boss = () => sent.filter((x) => x.indexOf("[보스] ") !== -1);
    r = say("보1", "/바포 2시간10분", "B1");
    t("보스: 2시간10분 시작", r.indexOf("[보스타이머] 바포 — 2시간 10분 뒤 출현 (") !== -1 && r.indexOf("5분 전·2분 전에 알려드릴게요") !== -1, r);
    for (const [w, want] of [["/오크 2시간 10분", "2시간 10분"], ["/오크 130분", "2시간 10분"], ["/오크 2:10", "2시간 10분"], ["/오크 130", "2시간 10분"], ["/오크 2시간", "2시간 뒤"], ["/골드 바포 45분", "45분"]]) {
        r = say("보1", w, "B1");
        t("보스: 시간 꼴 " + w, r.indexOf("[보스타이머] ") !== -1 && r.indexOf(want) !== -1, r);
    }
    t("보스: 두 낱말 이름도 그대로", say("보1", "/골드 바포", "B1").indexOf("[보스타이머] 골드 바포 출현까지 45분") !== -1);
    t("보스: 같은 이름 다시 = 새 시간", say("보1", "/오크 20분", "B1").indexOf("새 시간으로") !== -1);
    t("보스: /이름 = 남은 시간", say("보2", "/바포", "B2").indexOf("[보스타이머] 바포 출현까지 2시간 10분") !== -1);
    r = say("보2", "/보스타이머", "B2");
    t("보스: 목록 (가까운 것부터)", r.indexOf("[보스타이머] 3개") !== -1 && r.indexOf("• 오크 — 20분 남음") < r.indexOf("• 골드 바포") && r.indexOf("• 골드 바포") < r.indexOf("• 바포 —"), r);
    t("보스: 3분 미만 거절", say("보1", "/고블린 2", "B1").indexOf("3분 이상") !== -1);
    t("보스: 48시간 넘으면 거절", say("보1", "/고블린 49시간", "B1").indexOf("48시간까지만") !== -1);
    t("보스: 다른 명령은 그대로 (/로또 3)", say("보1", "/로또 3", "B1").indexOf("보스") === -1);
    t("보스: 다른 명령은 그대로 (/경험치 110)", say("보1", "/경험치 110", "B1").indexOf("보스") === -1);
    t("보스: 퐁듀를 꺼도 /퐁듀 20 은 보스 아님", say("후파", "/퐁듀 20", "HX").indexOf("보스") === -1);
    t("보스: 시간 없는 / 말은 무반응", say("보1", "/안녕하세요", "B1") === "" && say("보1", "/없는보스", "B1") === "");
    t("보스: 없는 이름 취소는 무반응", say("보1", "/없는보스 취소", "B1") === "" && say("보1", "/없는보스 0", "B1") === "");
    t("보스: 취소", say("보1", "/골드 바포 취소", "B1").indexOf("골드 바포 타이머를 삭제했어요") !== -1);
    t("보스: 0 으로도 끔", say("보1", "/오크 0", "B1").indexOf("오크 타이머를 삭제했어요") !== -1);
    say("보1", "/고렘 30분", "B1");
    t("보스: /이름 삭제 (2026-12-14 사용자)", say("보2", "/고렘 삭제", "B2").indexOf("고렘 타이머를 삭제했어요") !== -1 && say("보2", "/고렘", "B2") === "");
    t("보스: 없는 이름 삭제는 무반응", say("보1", "/없는보스 삭제", "B1") === "");
    // 시간 흐름 — 바포 2시간 10분
    shift += 124 * M;                                                    // 6분 남음 (시계는 말이 올 때 1분 넘게 지났으면 돈다)
    say("x", "ㅎㅇ", "X1");
    t("보스: 5분 전 아직", boss().length === 0, sent);
    shift += 70000;                                                      // 4분 50초 남음
    say("x", "ㅎㅇ", "X1");
    t("보스: 5분 전 알림", boss().length === 1 && boss()[0].indexOf("[보스] 바포 출현 5분전") !== -1, sent);
    shift += 70000;
    say("x", "ㅎㅇ", "X1");
    t("보스: 5분 전은 한 번만", boss().length === 0, sent);
    shift += 110000;                                                     // 1분 50초 남음
    say("x", "ㅎㅇ", "X1");
    t("보스: 2분 전 알림", boss().length === 1 && boss()[0].indexOf("[보스] 바포 출현 2분전") !== -1, sent);
    shift += 3 * M;
    say("x", "ㅎㅇ", "X1");
    t("보스: 끝나면 조용히 지움", boss().length === 0 && say("x", "/바포", "X1") === "", sent);
    t("보스: 목록 비었음", say("x", "/보스타이머", "X1").indexOf("지금 도는 타이머가 없어요") !== -1);
    // 시계가 늦어 둘 다 지났으면 2분전만
    say("보1", "/고블린 10분", "B1");
    shift += 9 * M;
    say("x", "ㅎㅇ", "X1");
    t("보스: 늦으면 가까운 것만 (2분전)", boss().length === 1 && boss()[0].indexOf("고블린 출현 2분전") !== -1, sent);
    // 5분 이하로 넣으면 2분 전만
    r = say("보1", "/슬라임 4분", "B1");
    t("보스: 4분이면 2분 전만 안내", r.indexOf("\n2분 전에 알려드릴게요") !== -1, r);
    shift += 2 * M + 10000;
    say("x", "ㅎㅇ", "X1");
    t("보스: 4분짜리 → 2분전만", boss().length === 1 && boss()[0].indexOf("슬라임 출현 2분전") !== -1, sent);
    // 취소한 건 안 울림 + 데이터 파일에 남음
    say("보1", "/트롤 30분", "B1"); say("보1", "/트롤 취소", "B1");
    say("보1", "/킹 1시간", "B1");
    t("보스: 데이터 파일에 저장", fs.readdirSync(HERE).filter((d) => d.indexOf("proj") === 0).some((d) => {
        try { return JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, d, "data", DBFILE), "utf8")).boss || {}).indexOf("킹") !== -1; } catch (e) { return false; }
    }));
    shift += 26 * M;
    say("x", "ㅎㅇ", "X1");
    t("보스: 취소한 건 안 울림", boss().length === 0, sent);
    t("보스: /보스타이머 는 등록 거절", say("보1", "/등록 /보스타이머 놀자", "B1").indexOf("보스타이머 놀자") === -1);
    t("보스: 메뉴얼에 안내", say("x", "/메뉴얼", "X1").indexOf("👹 보스타이머") !== -1);
    say("보1", "/킹 취소", "B1");
    // 타이머 20개 — 같은 때 걸린 알림은 한 메시지로 묶는다 (2026-12-14 사용자: 10개·20개가 될 수 있어)
    for (let i = 1; i <= 20; i++) say("보1", "/보스" + i + " " + (i <= 10 ? "30분" : "31분"), "B1");
    t("보스: 20개 목록", say("x", "/보스타이머", "X1").indexOf("[보스타이머] 20개") !== -1);
    shift += 25 * M + 30000;                                             // 앞 10개는 4분 30초 남음, 뒤 10개는 5분 30초
    say("x", "ㅎㅇ", "X1");
    t("보스: 같은 때 10개는 한 메시지", boss().length === 1 && boss()[0].split("\n").length === 10 && boss()[0].indexOf("[보스] 보스1 출현 5분전") !== -1 && boss()[0].indexOf("보스11") === -1, sent);
    shift += 70000;
    say("x", "ㅎㅇ", "X1");
    t("보스: 뒤 10개도 한 메시지", boss().length === 1 && boss()[0].split("\n").length === 10 && boss()[0].indexOf("[보스] 보스11 출현 5분전") !== -1, sent);
    shift += 10 * M;
    say("x", "ㅎㅇ", "X1");
    globalThis.Date = RealDateB;
}

// ── 9. 토마토봇 재련 끄기 (2026-12-07 사용자: 토마토봇에서 제련 기능 꺼줘) — 진짜 본체(REFINE_ON = false)로 새로 띄워 본다 ──
if (KIND === "토마토") {
    const PJ9 = path.join(HERE, "proj-refine-off");
    fs.cpSync(PROJ, PJ9, { recursive: true });
    fs.writeFileSync(path.join(PJ9, KEY + "_body.js"), BODY_REAL);
    remoteBody = BODY_REAL;
    globalThis.Projects = { getSelf: () => ({ directory: dirObj(PJ9.replace(/\\/g, "/")), getDataDirectory: () => dirObj(path.join(PJ9, "data").replace(/\\/g, "/")) }) };
    main = await import(pathToFileURL(path.join(PJ9, "main.js")).href);
    await flush(); await flush();
    say("영희", "안녕", "R1");
    for (const w of ["재련가즈아", "제련가즈아", "/재련가즈아", "/제련", "/확률", "/확률업", "/확률업 20 23시"]) {
        t("재련 꺼짐 — 무반응: " + w, say("영희", w, "R1") === "" && say("후파", w, "HX") === "");
    }
    for (const w of ["/초기화", "/삭제", "/지정_영희_5", "/초기화_영희", "/전부_3"]) {
        t("재련 꺼짐 — 관리자 명령도 무반응: " + w, say("후파", w, "HX") === "");
    }
    r = say("x", "/메뉴얼", "HX");
    t("재련 꺼짐 — 메뉴얼에서 재련·파괴 안내 빠짐", r.indexOf("재련가즈아") === -1 && r.indexOf("파괴") === -1 && r.indexOf("/제련") === -1 && r.indexOf("/랭킹 — 지난주 떠든 사람") !== -1 && r.indexOf("📝 명령어 등록") !== -1, r);
    t("재련 꺼짐 — 다른 기능은 그대로 (/로또 3)", say("영희", "/로또 3", "R1").split("\n").length >= 3);
    r = say("영희", "/등록 모여 8시에 모여요", "R1"); const r2 = say("철수", "모여", "R1");
    t("재련 꺼짐 — 등록은 그대로", r.indexOf("등록") !== -1 && r2.indexOf("8시에 모여요") !== -1, [r, r2]);
    t("재련 꺼짐 — 재련 명령어는 여전히 등록 거절", say("영희", "/등록 재련가즈아 놀자", "R1").indexOf("등록할 수 없습니다") !== -1);
    await chatRankTests(false);
    t("재련 꺼짐 — 재련 기록은 남음", Object.keys(JSON.parse(fs.readFileSync(path.join(PJ9, "data", DBFILE), "utf8")).userData || {}).length > 0);
}

console.log(ok + " 통과, " + bad + " 실패");
process.exit(0);
