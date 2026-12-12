import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { DioramaCharacterSpec } from "./types";
import type { LightingPalette } from "./DioramaAtmosphere";

/**
 * Original Prism Diorama 3.0 — Painterly Editorial Cutout Character (Multi-Outfit & Multi-Hair)
 *
 * 100% ORIGINAL DESIGN (Zero bean-head / zero stick-figure / zero thick cartoon ink):
 * - Supports 5 distinct outfits (`trench-coat`, `hoodie`, `cardigan`, `blazer`, `sweater`),
 *   5 hair silhouettes (`parted`, `bob`, `wavy`, `short-crop`, `ponytail`),
 *   and 4 accessories (`scarf`, `glasses`, `backpack`, `none`) so episodes NEVER look like clones!
 * - Physically motivated shading synced to the active 3D scene LightingPalette + grounded 30fps rig
 *   (feet locked strictly to y=0) + invisible 3D shadow proxy (`castShadow`).
 */

function shadeHex(hex: string, factor: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function mixHex(a: string, b: string, t: number): string {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  ca.lerp(cb, t);
  return `#${ca.getHexString()}`;
}

function drawPainterlyCharacter(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: DioramaCharacterSpec,
  palette: LightingPalette,
  frame: number
) {
  ctx.clearRect(0, 0, w, h);

  const isBackView = Math.abs(spec.facingY ?? 0) > 2.0;
  const isSeated = spec.pose === "seated-slump" || spec.pose === "laugh-chat";
  const isLaugh = spec.pose === "laugh-chat";
  const isWeary = spec.mood === "weary" || spec.pose === "seated-slump";
  const isHopeful = spec.mood === "hopeful" || spec.pose === "reach-warmth";
  const isReach = spec.pose === "reach-warmth";
  const isListen = spec.pose === "listen-close";

  const outfit = spec.outfit ?? "trench-coat";
  const hairStyle = spec.hairStyle ?? "parted";
  const accessory = spec.accessory ?? (spec.scarfColor ? "scarf" : "none");

  // Smooth grounded 30fps hierarchical motion (FEET STAY LOCKED!)
  const phase = (spec.x * 1.7 + spec.z * 1.3) * 2.1;
  const breath = Math.sin(frame * 0.08 + phase) * 3.5;
  const hipSway = Math.sin(frame * 0.04 + phase) * 0.025;
  const headTilt =
    (isWeary ? 0.14 : isListen ? -0.1 : isHopeful ? -0.05 : 0) +
    Math.sin(frame * 0.05 + phase) * 0.035;
  const blinkCycle = (frame + Math.floor(Math.abs(spec.x * 37))) % 115;
  const isBlink = blinkCycle >= 108 && blinkCycle <= 112;

  const coatBase = spec.coatColor || "#334155";
  const coatLight = mixHex(coatBase, palette.keyColor, 0.24);
  const coatDark = shadeHex(coatBase, 0.52);
  const accentBase = spec.scarfColor || "#F59E0B";
  const accentLight = mixHex(accentBase, "#FFFBEB", 0.26);
  const accentDark = shadeHex(accentBase, 0.58);
  const hairBase = spec.hairColor || "#1B182E";
  const hairHi = mixHex(hairBase, "#4F4670", 0.35);
  const hairDark = shadeHex(hairBase, 0.55);

  const skinBase = "#F2D4BA";
  const skinLit = mixHex(skinBase, palette.keyColor, 0.22);
  const skinShadow = mixHex("#B98B74", palette.ambientColor, 0.28);
  const rimCol = palette.rimColor;
  const outlineCol = "rgba(18, 16, 28, 0.55)";

  const lightDir = palette.lightSide === "left" ? -1 : 1;

  // Ground anchor at bottom center of 640x1024 canvas
  const cx = w * 0.5;
  const groundY = h - 42;

  // 1. LOCKED BOOTS / SNEAKERS & TROUSERS (NEVER MOVE VERTICALLY)
  const hipY = isSeated ? groundY - 210 : groundY - 310;
  const footSpread = isSeated ? 58 : 46;
  const isCasual = outfit === "hoodie" || outfit === "sweater";

  const drawLeg = (side: -1 | 1) => {
    const fx = cx + side * footSpread;
    const kneeX = cx + side * (footSpread + (isSeated ? 16 : 4));
    const kneeY = isSeated ? groundY - 120 : groundY - 165;
    const hx = cx + side * 36;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const legGrad = ctx.createLinearGradient(hx - 24, hipY, hx + 24, groundY);
    legGrad.addColorStop(0, isCasual ? "#283548" : "#1C2438");
    legGrad.addColorStop(1, isCasual ? "#172030" : "#0E1320");
    ctx.strokeStyle = legGrad;
    ctx.lineWidth = 42;
    ctx.beginPath();
    ctx.moveTo(hx, hipY);
    ctx.quadraticCurveTo(kneeX, kneeY, fx, groundY - 20);
    ctx.stroke();

    ctx.strokeStyle = `${rimCol}44`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx + side * 18, hipY + 18);
    ctx.quadraticCurveTo(kneeX + side * 18, kneeY, fx + side * 16, groundY - 24);
    ctx.stroke();

    // Sneakers for hoodie/sweater, dark boots for coat/blazer
    ctx.fillStyle = isCasual ? "#E2E8F0" : "#16141F";
    ctx.beginPath();
    ctx.ellipse(fx + side * 10, groundY - 12, 35, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isCasual) {
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.ellipse(fx + side * 10, groundY - 16, 26, 10, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  };

  drawLeg(-1);
  drawLeg(1);

  // 2. UPPER TORSO + HEAD HIERARCHY (Pivots cleanly from hipY!)
  ctx.save();
  ctx.translate(cx, hipY + breath);
  ctx.rotate(hipSway);

  const shoulderY = -248;

  // Backpack peeking behind shoulders (if accessory === "backpack")
  if (accessory === "backpack") {
    ctx.fillStyle = shadeHex(accentBase, 0.72);
    ctx.beginPath();
    ctx.roundRect(-108, shoulderY + 20, 216, 185, 36);
    ctx.fill();
    ctx.strokeStyle = outlineCol;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const drawArm = (side: -1 | 1, isFront: boolean) => {
    const sx = side * 86;
    const sy = shoulderY + 34;

    const swing = Math.sin(frame * 0.06 + phase + side) * 8;
    let elbowX = sx + side * 38;
    let elbowY = sy + 112 + swing * 0.4;
    let handX = sx + side * 24;
    let handY = sy + 218 + swing;

    if (isReach && side === 1) {
      elbowX = sx + 62;
      elbowY = sy + 64;
      handX = sx + 126;
      handY = sy + 28 + swing * 0.5;
    } else if (isLaugh && isFront) {
      elbowX = sx + side * 46;
      elbowY = sy + 88;
      handX = sx + side * 12;
      handY = sy + 140 + Math.sin(frame * 0.16) * 6;
    } else if (isWeary) {
      elbowX = sx + side * 22;
      elbowY = sy + 116;
      handX = sx + side * 4;
      handY = sy + 204;
    }

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = outlineCol;
    ctx.lineWidth = 48;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    ctx.strokeStyle = side === lightDir ? coatLight : coatDark;
    ctx.lineWidth = 42;
    ctx.stroke();

    // Ribbed cuff accent
    ctx.fillStyle = outfit === "hoodie" || outfit === "sweater" ? shadeHex(coatBase, 0.75) : accentBase;
    ctx.beginPath();
    ctx.arc(handX, handY - 8, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = side === lightDir ? skinLit : skinShadow;
    ctx.beginPath();
    ctx.arc(handX, handY + 10, 17, 0, Math.PI * 2);
    ctx.fill();
  };

  drawArm(-1, false);

  // DISTINCT OUTFIT SILHOUETTE
  const coatGrad = ctx.createLinearGradient(-120 * lightDir, shoulderY, 130 * lightDir, 90);
  coatGrad.addColorStop(0, coatLight);
  coatGrad.addColorStop(0.55, coatBase);
  coatGrad.addColorStop(1, coatDark);
  ctx.fillStyle = coatGrad;

  if (outfit === "hoodie" || outfit === "sweater") {
    // Straight relaxed boxy pullover silhouette (shorter than trench coat!)
    ctx.beginPath();
    ctx.roundRect(-102, shoulderY + 6, 204, 272, [46, 46, 22, 22]);
    ctx.fill();

    // Ribbed waist hem
    ctx.fillStyle = shadeHex(coatBase, 0.68);
    ctx.beginPath();
    ctx.roundRect(-100, shoulderY + 244, 200, 34, [6, 6, 18, 18]);
    ctx.fill();

    if (outfit === "hoodie" && !isBackView) {
      // Hood collar fold + kangaroo front pocket + drawstrings!
      ctx.fillStyle = shadeHex(coatBase, 0.78);
      ctx.beginPath();
      ctx.roundRect(-64, shoulderY - 12, 128, 44, 22);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-66, shoulderY + 150, 132, 76, 22);
      ctx.fill();
      ctx.strokeStyle = "#F8FAFC";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-22, shoulderY + 26);
      ctx.lineTo(-24, shoulderY + 96);
      ctx.moveTo(22, shoulderY + 26);
      ctx.lineTo(24, shoulderY + 96);
      ctx.stroke();
    } else if (outfit === "sweater" && !isBackView) {
      // Cozy horizontal knit accent band across chest
      ctx.fillStyle = `${accentBase}CC`;
      ctx.fillRect(-98, shoulderY + 96, 196, 28);
      ctx.fillStyle = "rgba(255,250,240,0.28)";
      ctx.fillRect(-98, shoulderY + 132, 196, 10);
    }
  } else if (outfit === "cardigan" || outfit === "blazer") {
    // Medium-length tailored jacket/cardigan silhouette
    ctx.beginPath();
    ctx.roundRect(-100, shoulderY + 8, 200, 290, [40, 40, 20, 20]);
    ctx.fill();

    if (!isBackView) {
      // Inner cream shirt V-opening
      ctx.fillStyle = "#F8F3EB";
      ctx.beginPath();
      ctx.moveTo(-34, shoulderY + 12);
      ctx.lineTo(34, shoulderY + 12);
      ctx.lineTo(outfit === "blazer" ? 0 : 22, shoulderY + (outfit === "blazer" ? 135 : 288));
      ctx.lineTo(outfit === "blazer" ? 0 : -22, shoulderY + (outfit === "blazer" ? 135 : 288));
      ctx.closePath();
      ctx.fill();

      if (outfit === "blazer") {
        // Sharp lapel V-lines + tie/accent stripe
        ctx.strokeStyle = shadeHex(coatBase, 0.45);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-42, shoulderY + 18);
        ctx.lineTo(0, shoulderY + 136);
        ctx.lineTo(42, shoulderY + 18);
        ctx.stroke();
      } else {
        // Soft cardigan vertical knit trim
        ctx.strokeStyle = shadeHex(coatBase, 0.65);
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(-26, shoulderY + 20);
        ctx.lineTo(-22, shoulderY + 286);
        ctx.moveTo(26, shoulderY + 20);
        ctx.lineTo(22, shoulderY + 286);
        ctx.stroke();
      }
    }
  } else {
    // Classic tailored A-line trench coat
    ctx.beginPath();
    ctx.moveTo(-88, shoulderY + 10);
    ctx.quadraticCurveTo(0, shoulderY - 12, 88, shoulderY + 10);
    ctx.bezierCurveTo(118, shoulderY + 125, 138, 12, 146, 68);
    ctx.quadraticCurveTo(0, 88, -146, 68);
    ctx.bezierCurveTo(-138, 12, -118, shoulderY + 125, -88, shoulderY + 10);
    ctx.closePath();
    ctx.fill();

    const hemGrad = ctx.createLinearGradient(0, -10, 0, 80);
    hemGrad.addColorStop(0, "rgba(0,0,0,0)");
    hemGrad.addColorStop(1, `${palette.hemiGround}66`);
    ctx.fillStyle = hemGrad;
    ctx.fill();

    ctx.strokeStyle = "rgba(255,245,230,0.11)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-42, shoulderY + 75);
    ctx.quadraticCurveTo(-56, -60, -68, 62);
    ctx.moveTo(46, shoulderY + 80);
    ctx.quadraticCurveTo(60, -50, 74, 60);
    ctx.stroke();

    if (!isBackView) {
      ctx.strokeStyle = "rgba(10,12,24,0.38)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 46);
      ctx.lineTo(0, 68);
      ctx.stroke();

      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = "#E7C58B";
        ctx.beginPath();
        ctx.arc(16, shoulderY + 108 + b * 54, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Backpack straps over shoulders (front view)
  if (accessory === "backpack" && !isBackView) {
    ctx.strokeStyle = accentDark;
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-64, shoulderY + 18);
    ctx.quadraticCurveTo(-58, shoulderY + 115, -82, shoulderY + 195);
    ctx.moveTo(64, shoulderY + 18);
    ctx.quadraticCurveTo(58, shoulderY + 115, 82, shoulderY + 195);
    ctx.stroke();
  }

  // Head-to-collar cast shadow on upper chest
  const chestShadow = ctx.createRadialGradient(0, shoulderY + 14, 12, 0, shoulderY + 24, 95);
  chestShadow.addColorStop(0, "rgba(8, 10, 22, 0.48)");
  chestShadow.addColorStop(1, "rgba(8, 10, 22, 0)");
  ctx.fillStyle = chestShadow;
  ctx.beginPath();
  ctx.ellipse(0, shoulderY + 22, 92, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rim highlight along lit side of outfit
  ctx.strokeStyle = `${rimCol}88`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(86 * lightDir, shoulderY + 16);
  ctx.lineTo((outfit === "trench-coat" ? 136 : 98) * lightDir, shoulderY + 260);
  ctx.stroke();

  // Optional Woven Scarf Accessory (ONLY if accessory === "scarf")
  if (accessory === "scarf") {
    const scarfGrad = ctx.createLinearGradient(-75, shoulderY - 22, 75, shoulderY + 34);
    scarfGrad.addColorStop(0, accentLight);
    scarfGrad.addColorStop(0.55, accentBase);
    scarfGrad.addColorStop(1, accentDark);

    ctx.fillStyle = scarfGrad;
    ctx.beginPath();
    ctx.roundRect(-72, shoulderY - 20, 144, 52, 26);
    ctx.fill();
    ctx.strokeStyle = outlineCol;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const ribbonSway = Math.sin(frame * 0.055 + phase) * 8;
    ctx.fillStyle = scarfGrad;
    ctx.beginPath();
    ctx.moveTo(22, shoulderY + 24);
    ctx.lineTo(64, shoulderY + 24);
    ctx.quadraticCurveTo(72 + ribbonSway * 0.5, shoulderY + 100, 62 + ribbonSway, shoulderY + 172);
    ctx.lineTo(24 + ribbonSway, shoulderY + 158);
    ctx.quadraticCurveTo(28 + ribbonSway * 0.5, shoulderY + 95, 22, shoulderY + 24);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(26 + ribbonSway * 0.7, shoulderY + 128);
    ctx.lineTo(62 + ribbonSway * 0.7, shoulderY + 134);
    ctx.moveTo(25 + ribbonSway * 0.85, shoulderY + 144);
    ctx.lineTo(61 + ribbonSway * 0.85, shoulderY + 150);
    ctx.stroke();
  }

  drawArm(1, true);

  // 3. NECK & EXPRESSIVE PAINTERLY HEAD
  ctx.save();
  ctx.translate(0, shoulderY - 18);
  ctx.rotate(headTilt);

  ctx.fillStyle = skinShadow;
  ctx.fillRect(-20, -44, 40, 48);

  const headY = -108;
  const headRx = 72;
  const headRy = 82;

  // Back hair layer according to hairStyle
  ctx.fillStyle = hairBase;
  if (hairStyle === "bob") {
    ctx.beginPath();
    ctx.roundRect(-headRx - 18, headY - headRy - 6, (headRx + 18) * 2, headRy * 2 + 34, [82, 82, 34, 34]);
    ctx.fill();
  } else if (hairStyle === "wavy") {
    ctx.beginPath();
    ctx.roundRect(-headRx - 22, headY - headRy - 6, (headRx + 22) * 2, headRy * 2 + 72, [86, 86, 48, 48]);
    ctx.fill();
  } else if (hairStyle === "ponytail") {
    // Swept side ponytail silhouette behind ear
    ctx.beginPath();
    ctx.ellipse(58, headY + 28, 32, 68, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, headY - 8, headRx + 10, headRy + 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, headY - 8, headRx + 10, headRy + 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isBackView) {
    const backHairGrad = ctx.createLinearGradient(-headRx, headY - 60, headRx, headY + 60);
    backHairGrad.addColorStop(0, hairHi);
    backHairGrad.addColorStop(0.6, hairBase);
    backHairGrad.addColorStop(1, hairDark);
    ctx.fillStyle = backHairGrad;
    ctx.beginPath();
    ctx.ellipse(0, headY - 2, headRx + 8, headRy + 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `${rimCol}AA`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, headY - 4, headRx + 6, -Math.PI * 0.8, -Math.PI * 0.15);
    ctx.stroke();
  } else {
    // Ears
    ctx.fillStyle = skinShadow;
    ctx.beginPath();
    ctx.ellipse(-headRx + 2, headY + 8, 12, 18, -0.1, 0, Math.PI * 2);
    ctx.ellipse(headRx - 2, headY + 8, 12, 18, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted Oval Face Base
    const faceGrad = ctx.createRadialGradient(-26 * lightDir, headY - 24, 14, 0, headY, headRy + 16);
    faceGrad.addColorStop(0, skinLit);
    faceGrad.addColorStop(0.62, skinBase);
    faceGrad.addColorStop(1, skinShadow);
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(0, headY, headRx, headRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Directional crescent shadow + warm jaw bounce + rim light
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, headY, headRx, headRy, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = "rgba(28, 22, 52, 0.24)";
    ctx.beginPath();
    ctx.ellipse(-36 * lightDir, headY + 8, headRx, headRy + 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const jawGlow = ctx.createLinearGradient(0, headY + 38, 0, headY + headRy);
    jawGlow.addColorStop(0, "rgba(255,205,150,0)");
    jawGlow.addColorStop(1, "rgba(255,205,150,0.32)");
    ctx.fillStyle = jawGlow;
    ctx.fillRect(-headRx, headY + 36, headRx * 2, 52);

    ctx.strokeStyle = `${palette.keyColor}CC`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, headY, headRx - 3, lightDir > 0 ? -0.9 : 2.1, lightDir > 0 ? 0.9 : 4.0);
    ctx.stroke();

    ctx.restore();

    if (spec.mood === "hopeful" || spec.mood === "masked-smile" || isLaugh) {
      ctx.fillStyle = "rgba(244, 143, 120, 0.28)";
      ctx.beginPath();
      ctx.ellipse(-38, headY + 20, 16, 9, 0, 0, Math.PI * 2);
      ctx.ellipse(38, headY + 20, 16, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const eyeY = headY + 2;
    const drawEye = (ex: number) => {
      if (isBlink || isLaugh || spec.mood === "masked-smile") {
        ctx.strokeStyle = "#1E1B2E";
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(ex, eyeY + 5, 11, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#1E1B2E";
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 6.5, isWeary ? 5.2 : 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFBEB";
        ctx.beginPath();
        ctx.arc(ex + 2, eyeY - 2.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawEye(-26);
    drawEye(26);

    // Optional Sleek Editorial Glasses
    if (accessory === "glasses") {
      ctx.strokeStyle = "#1E293B";
      ctx.lineWidth = 3.5;
      ctx.fillStyle = "rgba(224, 242, 254, 0.14)";
      ctx.beginPath();
      ctx.arc(-26, eyeY + 1, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(26, eyeY + 1, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-5, eyeY);
      ctx.lineTo(5, eyeY);
      ctx.stroke();
    }

    // Eyebrows
    ctx.strokeStyle = "#242038";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    if (isWeary) {
      ctx.beginPath();
      ctx.moveTo(-40, eyeY - 14);
      ctx.quadraticCurveTo(-26, eyeY - 20, -14, eyeY - 22);
      ctx.moveTo(40, eyeY - 14);
      ctx.quadraticCurveTo(26, eyeY - 20, 14, eyeY - 22);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-39, eyeY - 19);
      ctx.quadraticCurveTo(-26, eyeY - 25, -14, eyeY - 19);
      ctx.moveTo(14, eyeY - 19);
      ctx.quadraticCurveTo(26, eyeY - 25, 39, eyeY - 19);
      ctx.stroke();
    }

    // Delicate nose + emotional mouth
    ctx.strokeStyle = "rgba(120, 75, 58, 0.42)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, eyeY + 6);
    ctx.lineTo(-3, eyeY + 22);
    ctx.lineTo(4, eyeY + 24);
    ctx.stroke();

    ctx.strokeStyle = "#5C3732";
    ctx.lineWidth = 3.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (isLaugh || spec.mood === "masked-smile" || isHopeful) {
      ctx.moveTo(-16, headY + 42);
      ctx.quadraticCurveTo(0, headY + (isLaugh ? 56 : 50), 16, headY + 42);
    } else if (isWeary) {
      ctx.moveTo(-13, headY + 46);
      ctx.quadraticCurveTo(0, headY + 41, 13, headY + 46);
    } else {
      ctx.moveTo(-12, headY + 44);
      ctx.quadraticCurveTo(0, headY + 46, 12, headY + 44);
    }
    ctx.stroke();

    // Forehead bangs shadow
    ctx.fillStyle = "rgba(24, 18, 44, 0.16)";
    ctx.beginPath();
    ctx.ellipse(0, headY - 38, headRx - 6, 20, 0, 0, Math.PI);
    ctx.fill();

    // Front Hair Crown & Bangs styled by hairStyle
    const hairGrad = ctx.createLinearGradient(-headRx, headY - 90, headRx, headY - 10);
    hairGrad.addColorStop(0, hairHi);
    hairGrad.addColorStop(0.6, hairBase);
    hairGrad.addColorStop(1, hairDark);
    ctx.fillStyle = hairGrad;

    if (hairStyle === "short-crop") {
      ctx.beginPath();
      ctx.moveTo(-headRx - 4, headY - 22);
      ctx.bezierCurveTo(-headRx - 8, headY - 96, headRx + 8, headY - 96, headRx + 4, headY - 22);
      ctx.lineTo(46, headY - 42);
      ctx.lineTo(18, headY - 32);
      ctx.lineTo(-10, headY - 46);
      ctx.lineTo(-38, headY - 32);
      ctx.closePath();
      ctx.fill();
    } else if (hairStyle === "bob" || hairStyle === "wavy") {
      ctx.beginPath();
      ctx.moveTo(-headRx - 6, headY + 12);
      ctx.bezierCurveTo(-headRx - 14, headY - 94, headRx + 14, headY - 94, headRx + 6, headY + 12);
      ctx.quadraticCurveTo(44, headY - 44, 6, headY - 36);
      ctx.quadraticCurveTo(-36, headY - 44, -headRx - 6, headY + 12);
      ctx.closePath();
      ctx.fill();
    } else {
      // parted or ponytail crown
      ctx.beginPath();
      ctx.moveTo(-headRx - 4, headY - 12);
      ctx.bezierCurveTo(-headRx - 10, headY - 92, headRx + 10, headY - 92, headRx + 4, headY - 12);
      ctx.quadraticCurveTo(42, headY - 46, 12, headY - 30);
      ctx.quadraticCurveTo(-18, headY - 52, -headRx - 4, headY - 12);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = `${palette.keyColor}55`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, headY - 18, headRx - 14, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.stroke();
  }

  ctx.restore(); // End head
  ctx.restore(); // End torso
}

export const DioramaFigure: React.FC<{
  spec: DioramaCharacterSpec;
  palette: LightingPalette;
  frame: number;
}> = ({ spec, palette, frame }) => {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 1024;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  const ctx = canvas.getContext("2d");
  if (ctx) {
    drawPainterlyCharacter(ctx, canvas.width, canvas.height, spec, palette, frame);
    texture.needsUpdate = true;
  }

  const scale = spec.scale ?? 1;
  const planeHeight = 2.25 * scale;
  const planeWidth = planeHeight * (640 / 1024);
  const yOffset = spec.y ?? 0;

  const cardYaw =
    Math.abs(spec.facingY ?? 0) > 2.0 ? 0 : Math.max(-0.42, Math.min(0.42, (spec.facingY ?? 0) * 0.45));

  return (
    <group position={[spec.x, yOffset, spec.z]}>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.38 * scale, 24]} />
        <meshBasicMaterial color="#05070E" transparent opacity={0.44} depthWrite={false} />
      </mesh>

      <mesh position={[0, 0.88 * scale, -0.05]} castShadow>
        <cylinderGeometry args={[0.16 * scale, 0.26 * scale, 1.72 * scale, 10]} />
        <meshStandardMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <mesh position={[0, planeHeight * 0.5, 0]} rotation={[0, cardYaw, 0]}>
        <planeGeometry args={[planeWidth, planeHeight]} />
        <meshBasicMaterial
          map={texture}
          transparent
          alphaTest={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};
