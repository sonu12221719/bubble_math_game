import React, { useEffect, useRef, useState } from "react";
import "./BubbleGame.css";

export default function BubbleGame() {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [bubbles, setBubbles] = useState([]);
  const [expectedIndex, setExpectedIndex] = useState(0);
  const [order, setOrder] = useState([]);
  const [perQTime, setPerQTime] = useState(10);
  const [timeLeft, setTimeLeft] = useState(10);
  const [running, setRunning] = useState(false);
  const [popup, setPopup] = useState(null); // new popup message
  const timerRef = useRef(null);
  const levelCap = 100;

  const randomNumber = (max, decimalChance) => {
    const isDecimal = Math.random() < decimalChance;
    const base = Math.random() * max + 0.5;
    return isDecimal ? +base.toFixed(2) : Math.floor(base);
  };

  const operatorsForLevel = (lvl) => {
    const allOps = ["+", "-", "*", "/", "%"];
    const weights =
      lvl < 5
        ? { "+": 4, "-": 4, "*": 1, "/": 0.5, "%": 0.5 }
        : lvl < 20
        ? { "+": 3, "-": 3, "*": 2, "/": 1, "%": 1 }
        : { "+": 2, "-": 2, "*": 2, "/": 2, "%": 2 };
    const pool = allOps.flatMap((op) => Array(Math.round(weights[op] * 10)).fill(op));
    return pool;
  };

  const generateEquation = (lvl) => {
    const ops = operatorsForLevel(lvl);
    const minOperands = 2;
    const maxOperands = Math.min(2 + Math.floor(lvl / 10), 6);
    const operandCount =
      Math.floor(Math.random() * (maxOperands - minOperands + 1)) + minOperands;
    const decimalChance = Math.min(0.15 + lvl * 0.008, 0.7);
    const maxNum = Math.min(8 + lvl * 0.8, 40);

    let eq = "";
    for (let i = 0; i < operandCount; i++) {
      let num = randomNumber(maxNum, decimalChance);
      eq += num;
      if (i < operandCount - 1) {
        const op = ops[Math.floor(Math.random() * ops.length)];
        eq += op;
      }
    }
    return eq;
  };

  const safeEval = (expr) => {
    try {
      const val = Function('"use strict";return (' + expr + ")")();
      return Number.isFinite(val) ? +val.toFixed(2) : 0;
    } catch {
      return 0;
    }
  };

  const createBubblesForLevel = (lvl) => {
    const start = 3;
    const bubbleCount = Math.min(start + Math.floor(lvl / 2), 14);
    const arr = [];
    for (let i = 0; i < bubbleCount; i++) {
      let eq = generateEquation(lvl);
      let val = safeEval(eq);
      let tries = 0;
      while ((!Number.isFinite(val) || isNaN(val)) && tries < 5) {
        eq = generateEquation(lvl);
        val = safeEval(eq);
        tries++;
      }
      arr.push({
        id: `${lvl}-${Date.now()}-${i}`,
        eq,
        value: val,
        left: Math.random() * 80 + "%",
        top: Math.random() * 70 + "%",
        status: "default",
      });
    }

    const orderArr = arr
      .map((b, idx) => ({ val: b.value, tie: idx, id: b.id }))
      .sort((a, b) => {
        if (a.val === b.val) return a.tie - b.tie;
        return a.val - b.val;
      })
      .map((x) => ({ value: x.val, id: x.id }));

    setBubbles(arr);
    setOrder(orderArr);
    setExpectedIndex(0);
  };

  const perQuestionTimeForLevel = (lvl) => {
    if (lvl <= 10) return 10;
    if (lvl <= 55) return 7;
    return 5;
  };

  const startLevel = (lvl) => {
    createBubblesForLevel(lvl);
    const qTime = perQuestionTimeForLevel(lvl);
    setPerQTime(qTime);
    setTimeLeft(qTime);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          endGame("⏰ Question time expired!");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  };

  const startGame = () => {
    setPopup(null);
    setLevel(1);
    setScore(0);
    setRunning(true);
    startLevel(1);
  };

  const handleClick = (bubble) => {
    if (!running) return;
    const expected = order[expectedIndex];
    if (!expected) return;

    if (bubble.id === expected.id) {
      const base = 10 * Math.min(level, 50);
      const bonus = Math.round(timeLeft * 2);
      setScore((s) => s + base + bonus);

      setBubbles((prev) =>
        prev.map((b) => (b.id === bubble.id ? { ...b, status: "correct" } : b))
      );

      clearInterval(timerRef.current);
      const nextIndex = expectedIndex + 1;
      if (nextIndex >= order.length) {
        if (level >= levelCap) {
          setRunning(false);
          clearInterval(timerRef.current);
          showPopup(`🎉 You beat all ${levelCap} levels!`, score + base + bonus);
          return;
        } else {
          setTimeout(() => {
            setLevel((lv) => {
              const nl = lv + 1;
              startLevel(nl);
              return nl;
            });
            setScore((s) => s + Math.round(level * 5));
          }, 600);
        }
      } else {
        setExpectedIndex(nextIndex);
        const qTime = perQuestionTimeForLevel(level);
        setPerQTime(qTime);
        setTimeLeft(qTime);
        timerRef.current = setInterval(() => {
          setTimeLeft((t) => {
            if (t <= 1) {
              clearInterval(timerRef.current);
              endGame("⏰ Question time expired!");
              return 0;
            }
            return t - 1;
          });
        }, 1000);
      }
    } else {
      setBubbles((prev) =>
        prev.map((b) => (b.id === bubble.id ? { ...b, status: "wrong" } : b))
      );
      endGame("❌ Wrong bubble clicked!");
    }
  };

  const endGame = (msg) => {
    clearInterval(timerRef.current);
    setRunning(false);
    showPopup(msg, score);
  };

  const showPopup = (message, finalScore) => {
    setPopup({ message, finalScore });
  };

  const closePopup = () => {
    setPopup(null);
    setBubbles([]);
    setOrder([]);
    setExpectedIndex(0);
    setTimeLeft(0);
  };

  useEffect(() => {
    return () => clearInterval(timerRef.current);
  }, []);

  const difficultyLabel = (lvl) =>
    lvl <= 10 ? "Easy" : lvl <= 55 ? "Medium" : "Hard";

  return (
    <div className="game-container">
      <h1 className="title">🧮 Bubble Math — 100 Levels</h1>

      <div className="scoreboard">
        <div>Level: <strong>{level}</strong> / 100</div>
        <div>Difficulty: <strong>{difficultyLabel(level)}</strong></div>
        <div>Score: <strong>{score}</strong></div>
        <div>Question Time: <strong>{perQTime}s</strong></div>
        <div>Time Left: <strong>{timeLeft}s</strong></div>
      </div>

      <div className="game-area">
        {bubbles.map((b) => (
          <div
            key={b.id}
            className={`bubble ${b.status === "correct" ? "bubble-correct" : ""} ${b.status === "wrong" ? "bubble-wrong" : ""}`}
            style={{ left: b.left, top: b.top }}
            onClick={() => handleClick(b)}
          >
            {b.eq}
          </div>
        ))}
      </div>

      {!running ? (
        <button className="start-btn" onClick={startGame}>
          Start Game (100 levels)
        </button>
      ) : (
        <button
          className="start-btn danger"
          onClick={() => endGame("You quit the game.")}
        >
          Quit
        </button>
      )}

      {/* ✅ Modern Popup Modal */}
      {popup && (
        <div className="popup-overlay">
          <div className="popup">
            <h2>{popup.message}</h2>
            <p>Final Score: <strong>{popup.finalScore}</strong></p>
            <button onClick={closePopup} className="popup-btn">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
