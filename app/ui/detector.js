// SPDX-License-Identifier: GPL-3.0-only
// Pose preview for NODS7411 through STEP7424. Playback and headset eligibility stay in firmware.
(() => {
  "use strict";
  const CAL = 0, LEFT = 1, RIGHT = 2, READY = 3, NOD = 4;
  const HOME = 262691453, STILL = 56224202, CAL_LIMIT = 112467677, NOD_YAW = 451419253;

  function threshold(degrees, fallback) {
    const angle = Number.isFinite(degrees) && degrees >= 0 && degrees < 180 ? degrees : fallback;
    return Math.round(Math.tan(angle * Math.PI / 360) * 4294967296);
  }

  // Keep the high word of the exact product, including threshold boundary cases.
  function limit(d, k) {
    return Number((BigInt(d) * BigInt(k)) >> 32n);
  }

  function dot(q, c) {
    return q[0]*c[0] + q[1]*c[1] + q[2]*c[2] + q[3]*c[3];
  }

  function heading(q, c) {
    return q[3]*c[0] - q[0]*c[3] - q[1]*c[2] + q[2]*c[1];
  }

  class NodsDetector {
    constructor(walk = false) {
      this.walk = walk;
      this.reset();
    }

    reset() {
      this.phase = CAL;
      this.valid = false;
      this.side = null;
      this.ref = this.probe = null;
      this.last = this.began = this.maximum = 0;
      this.yaw = this.pitch = 0;
    }

    _result(event = 0) {
      const { phase, yaw, pitch, valid } = this;
      return { event, phase, yaw, pitch, valid };
    }

    _base(now, q, phase = CAL) {
      this.phase = phase;
      this.began = now;
      this.ref = this.probe = q;
      this.valid = true;
    }

    // WALK7423 and STEP7424. Same unsigned ticks, WXYZ math and integer comparisons as
    // the headset. UI uses event/phase 5 for an upward gesture.
    _course(now,q,D,H,P,n,down,nod,turn,up) {
      const elapsed = (now - this.began) >>> 0;
      const base = (phase=CAL) => this._base(now,q,phase);
      const enter = phase => {this.phase=phase;this.began=now;};
      const RECENTER=8, UP=5, CANCEL=7;
      const stride=this.walk==='STEP7424';
      const withinPlane = v => {
        const total=limit(n,dot(this.ref,this.ref));
        return limit(D,D)+limit(v,v)>=total-Math.floor(total*(stride?21:11)/1024);
      };
      const nearVertical=()=>H*(stride?12:(P*23>D?14:23))<=D && P<=D && withinPlane(P);
      const tangent=()=>Math.floor(H/Math.floor(D/1024));
      let event=0;
      if (this.phase===CAL || this.phase===RECENTER) {
        const moving=this.phase===RECENTER;
        if (D<60000000 || H>limit(D,moving?NOD_YAW:CAL_LIMIT)) base(RECENTER);
        else if (elapsed>=(moving?500:240)) base(READY);
      } else if (D<60000000 || H>limit(D,stride?3603905474:2479700525)) {
        base(RECENTER);
      } else if (this.phase===NOD || this.phase===UP || this.phase===CANCEL) {
        if(stride && elapsed>=1000){
          base(RECENTER);
          return this._result();
        }
        const stray=this.phase===NOD && H>limit(D,NOD_YAW);
        if (this.phase!==NOD && (!nearVertical() || (down && P*23>D))) this.phase=CANCEL;
        if (stray || (P*23<=D && (!stride || H<=limit(D,HOME)))) {
          if (elapsed<80 && this.phase===NOD) enter(READY);
          else {
            if(elapsed>=80 && elapsed<=750 && H<=limit(D,HOME) && this.phase!==CANCEL) event=this.phase;
            base();
          }
        }
      } else if (this.phase===READY) {
        if (H>limit(D,threshold(turn,23))) {
          if(!withinPlane(H)) base(RECENTER);
          else { this.maximum=tangent();enter(this.yaw<0?RIGHT:LEFT); }
        } else if ((stride?(H<P && H*12<=D):H*(down?23:14)<=D) && P>limit(D,down?threshold(nod,10.5):threshold(up,15))) {
          enter(down?NOD:nearVertical()?UP:CANCEL);
        } else if (stride) {
          if(H<=limit(D,757318616) && P<=limit(D,HOME)){
            if(elapsed>=225){
              // Keep both averages in the same quaternion hemisphere.
              const sign=dot(q,this.ref)<0?-1:1;
              this.ref=this.ref.map((v,i)=>(v+this.probe[i])>>1);
              this.probe=this.probe.map((v,i)=>(v+sign*q[i])>>1);
              this.began=now;
            }
          } else if(elapsed>=800)base(RECENTER);
        } else if (elapsed>=300 && P<=(D>>>6)) {
          const den=Math.abs(dot(q,this.probe));
          const z=this.probe, tilt=q[3]*z[0]-q[0]*z[3]+q[1]*z[2]-q[2]*z[1];
          if(den>60000000 && Math.max(Math.abs(tilt),Math.abs(heading(q,z))>>>2)<=limit(den,142478739)) this.ref=z;
          this.began=now;this.probe=q;
        }
      } else if (elapsed>=800 || (stride && this.maximum>591 && elapsed>500)) base(RECENTER);
      else {
        const current=tangent();
        this.maximum=Math.max(this.maximum,current);
        if(this.maximum-current>=101 && H<=limit(D,HOME)){
          if(elapsed>=80) event=this.phase;
          base();
        }
      }
      return this._result(event);
    }

    step(t, q, side, nod = 10.5, turn = 23, up=15) {
      if (!Number.isFinite(t) || (side !== 0 && side !== 1) ||
          !(Array.isArray(q) || ArrayBuffer.isView(q)) || q.length !== 4) {
        this.reset();
        return this._result();
      }
      // Copy WXYZ since a streaming decoder may reuse its input buffer.
      q = [q[0], q[1], q[2], q[3]];
      const n = q.every(v => Number.isInteger(v) && v >= -32768 && v <= 32767) ? dot(q, q) : 0;
      if (n <= 80000000 || n >= 120000000) {
        this.reset();
        return this._result();
      }
      const now = Math.round(t) >>> 0;
      const dt = (now - this.last) >>> 0;
      if (!this.valid || this.side !== side || dt > 180) {
        this.side = side;
        this.last = now;
        this.yaw = this.pitch = 0;
        this._base(now, q);
        return this._result();
      }
      if (!dt) return this._result();
      this.last = now;

      // Vertical component of q * conj(ref), and across-ear component of conj(ref) * q.
      const c = this.ref;
      const d = dot(q, c), h = heading(q, c);
      const p = q[3]*c[0] - q[0]*c[3] + q[1]*c[2] - q[2]*c[1];
      const D = Math.abs(d), H = Math.abs(h), P = Math.abs(p);
      const sign = d < 0 ? -1 : 1;
      this.yaw = h === 0 ? 0 : Math.atan2(h * sign, D) * 360 / Math.PI;
      this.pitch = p === 0 ? 0 : Math.atan2(p * sign * (side ? 1 : -1), D) * 360 / Math.PI;
      if(this.walk) return this._course(now,q,D,H,P,n,((p^d)>=0)===(side===1),nod,turn,up);
      const elapsed = (now - this.began) >>> 0;
      let event = 0;
      if (this.phase === CAL) {
        if (D < 60000000 || H > limit(D, CAL_LIMIT)) this._base(now, q);
        else if (elapsed >= 240) this._base(now, q, READY);
      } else if (this.phase === READY) {
        if (D >= 10000000 && H > limit(D, threshold(turn, 23))) {
          this.phase = (h ^ d) < 0 ? RIGHT : LEFT;
        } else if (H * 23 <= D && P > limit(D, threshold(nod, 10.5)) &&
                   ((p ^ d) >= 0) === (side === 1)) {
          this.phase = NOD;
          this.began = now;
        } else if (elapsed >= 300) {
          const den = Math.abs(dot(q, this.probe));
          if (den > 60000000 && Math.abs(heading(q, this.probe)) <= limit(den, STILL)) {
            this.ref = this.probe;
          }
          this.probe = q;
          this.began = now;
        }
      } else if (this.phase === NOD) {
        if (elapsed > 750 || H > limit(D, NOD_YAW)) {
          this._base(now, q);
        } else if (P * 23 <= D) {
          if (elapsed >= 80 && H <= limit(D, HOME)) event = NOD;
          this._base(now, q);
        }
      } else if (D >= 50000000 && H <= limit(D, HOME)) {
        event = this.phase;
        this._base(now, q);
      }
      return this._result(event);
    }
  }

  globalThis.NodsDetector = NodsDetector;
})();
