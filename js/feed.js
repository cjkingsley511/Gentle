/*
 * Gentle — vertical video feed.
 *
 * CSS does the swiping (scroll-snap). This file does four things:
 *   1. plays the post you are looking at and pauses every other one
 *   2. tap to pause / resume
 *   3. one global sound switch, because browsers only autoplay muted video
 *   4. like, share and keyboard shortcuts
 */
(function () {
    "use strict";

    var feed = document.getElementById("feed");
    var soundBtn = document.getElementById("sound");
    var soundIcon = document.getElementById("soundIcon");
    var posts = Array.prototype.slice.call(document.querySelectorAll(".post"));

    if (!feed || !posts.length) {
        return;
    }

    var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var soundOn = false;
    var current = null;

    function videoOf(post) {
        return post.querySelector(".post__video");
    }

    /* ---------- play / pause ---------- */

    function play(post) {
        var video = videoOf(post);
        var attempt = video.play();

        post.classList.remove("is-paused");

        // Autoplay can still be refused (low power mode, strict settings).
        // Show the play badge instead of pretending it worked.
        if (attempt && typeof attempt.catch === "function") {
            attempt.catch(function () {
                post.classList.add("is-paused");
            });
        }
    }

    function pause(post) {
        videoOf(post).pause();
        post.classList.add("is-paused");
    }

    function makeCurrent(post) {
        if (current === post) {
            return;
        }

        posts.forEach(function (other) {
            if (other !== post) {
                var video = videoOf(other);
                video.pause();
                video.currentTime = 0;              // next visit starts fresh
                other.classList.remove("is-paused");
                setProgress(other, 0);
            }
        });

        current = post;

        if (calm) {
            post.classList.add("is-paused");        // let the user start it
        } else {
            play(post);
        }
    }

    /* ---------- which post is on screen ---------- */

    var watcher = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                makeCurrent(entry.target);
            }
        });
    }, { root: feed, threshold: 0.6 });

    posts.forEach(function (post) {
        watcher.observe(post);
    });

    /* ---------- progress bar ---------- */

    function setProgress(post, fraction) {
        post.querySelector(".post__bar").style.width = (fraction * 100) + "%";
    }

    posts.forEach(function (post) {
        var video = videoOf(post);

        video.addEventListener("timeupdate", function () {
            if (video.duration) {
                setProgress(post, video.currentTime / video.duration);
            }
        });
    });

    /* ---------- tap to pause ---------- */

    posts.forEach(function (post) {
        post.querySelector(".post__tapzone").addEventListener("click", function () {
            var video = videoOf(post);

            if (video.paused) {
                play(post);
            } else {
                pause(post);
            }
        });
    });

    /* ---------- sound ---------- */

    function setSound(on) {
        soundOn = on;

        posts.forEach(function (post) {
            videoOf(post).muted = !on;
        });

        soundBtn.classList.toggle("is-on", on);
        soundBtn.setAttribute("aria-pressed", String(on));
        soundBtn.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
        soundIcon.textContent = on ? "🔊" : "🔇";
    }

    soundBtn.addEventListener("click", function () {
        setSound(!soundOn);

        // Unmuting counts as the user gesture, so start the post if it stalled.
        if (soundOn && current) {
            play(current);
        }
    });

    /* ---------- toast ---------- */

    var toast = document.createElement("p");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);

    var toastTimer;

    function say(message) {
        toast.textContent = message;
        toast.classList.add("is-up");

        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            toast.classList.remove("is-up");
        }, 1800);
    }

    /* ---------- rail buttons ---------- */

    feed.addEventListener("click", function (event) {
        var button = event.target.closest(".rail__btn");

        if (!button) {
            return;
        }

        var action = button.getAttribute("data-action");

        if (action === "like") {
            var counter = button.querySelector(".rail__count");
            var liked = button.getAttribute("aria-pressed") === "true";

            button.setAttribute("aria-pressed", String(!liked));
            counter.textContent = Number(counter.textContent) + (liked ? -1 : 1);
            return;
        }

        if (action === "share") {
            var link = window.location.href;

            if (navigator.share) {
                navigator.share({ url: link }).catch(function () { /* dismissed */ });
            } else if (navigator.clipboard) {
                navigator.clipboard.writeText(link).then(function () {
                    say("Link copied");
                }, function () {
                    say(link);
                });
            } else {
                say(link);
            }
            return;
        }

        if (action === "comment") {
            say("Comments are not built yet");
        }
    });

    /* ---------- keyboard ---------- */

    function step(direction) {
        var index = posts.indexOf(current);
        var next = posts[index + direction];

        if (next) {
            next.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
        }
    }

    document.addEventListener("keydown", function (event) {
        if (event.key === "ArrowDown" || event.key === "PageDown") {
            event.preventDefault();
            step(1);
        } else if (event.key === "ArrowUp" || event.key === "PageUp") {
            event.preventDefault();
            step(-1);
        } else if (event.key === " ") {
            event.preventDefault();

            if (current) {
                videoOf(current).paused ? play(current) : pause(current);
            }
        } else if (event.key === "m" || event.key === "M") {
            setSound(!soundOn);
        }
    });

    /* ---------- housekeeping ---------- */

    document.addEventListener("visibilitychange", function () {
        if (document.hidden && current) {
            videoOf(current).pause();
        } else if (!document.hidden && current && !current.classList.contains("is-paused")) {
            play(current);
        }
    });

    setSound(false);
    makeCurrent(posts[0]);
}());
