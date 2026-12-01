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
    var t = kwProfileType(member);
    var seen = ["들어올 때 " + kwTypeText(t)];
    function notify(who) {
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
    return "프로필 안내 사진: " + kwPhotoPath() + " (이 방 마지막 보내기: " + (kwPhotoLast[room] || "아직 없음") + ")\n" +
        "마지막 입장: " + (kwJoinLog[room] || "봇이 켜진 뒤 아직 없음");
}
