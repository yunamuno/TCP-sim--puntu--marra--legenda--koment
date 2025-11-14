/* Sección 200: Evento de Carga Principal y Definición de Constantes */
window.addEventListener('load', () => {
  // ---------- Constantes ----------
  const CONSTANTS = {
    ROBOTS: { UR3E: 'UR3e', ABB: 'ABB IRC5', FANUC: 'Fanuc LR Mate' },
    MODES: { EDUCATIONAL: 'educativo', INDUSTRIAL: 'industrial' },
    BLOCK_TYPES: { MOVE_J: 'move_block', MOVE_L: 'move_linear_block', MOVE_C: 'move_circular_block', WAIT: 'wait_block', SET_DO: 'set_do_block', WAIT_DI: 'wait_di_block' }
  };
  
  /* Sección 201: Límites de Alcance por Robot */
  const ROBOT_REACH_LIMITS = {
    [CONSTANTS.ROBOTS.UR3E]: 500,
    [CONSTANTS.ROBOTS.ABB]: 700,
    [CONSTANTS.ROBOTS.FANUC]: 550
  };

  /* Sección 202: Umbral de Advertencia de Singularidad */
  // ===== INICIO DEL CAMBIO (1/5) =====
  // Límite en mm para considerar que se está "cerca" del plano Y=0
  const SINGULARITY_THRESHOLD_Y_MM = 1;
  // ===== FIN DEL CAMBIO (1/5) =====


  /* Sección 203: Lógica de Divisores de Paneles (Splitters) */
  // ---------- Lógica de Splitter (código original sin cambios) ----------
  (function() {
    const splitters = Array.from(document.querySelectorAll('.splitter'));
    splitters.forEach(splitter => {
      let dragging = false, startX = 0, leftPanel = null, rightPanel = null, leftPanelWidth = 0, rightPanelWidth = 0;
      splitter.addEventListener('mousedown', e => {
        e.preventDefault();
        dragging = true;
        startX = e.clientX;
        leftPanel = splitter.previousElementSibling;
        rightPanel = splitter.nextElementSibling;
        if (!leftPanel || !rightPanel) return;
        leftPanelWidth = leftPanel.getBoundingClientRect().width;
        rightPanelWidth = rightPanel.getBoundingClientRect().width;
        document.body.style.cursor = 'col-resize';
        function onMouseMove(e) {
          if (!dragging) return;
          const dx = e.clientX - startX;
          let newLeftWidth = leftPanelWidth + dx;
          let newRightWidth = rightPanelWidth - dx;
          const minWidth = 140;
          if (newLeftWidth < minWidth) {
            newLeftWidth = minWidth;
            newRightWidth = leftPanelWidth + rightPanelWidth - newLeftWidth;
          }
          if (newRightWidth < minWidth) {
            newRightWidth = minWidth;
            newLeftWidth = leftPanelWidth + rightPanelWidth - newRightWidth;
          }
          leftPanel.style.flex = `0 0 ${newLeftWidth}px`;
          rightPanel.style.flex = `0 0 ${newRightWidth}px`;
          if (window.onPanelsResized) window.onPanelsResized();
        }
        function onMouseUp() {
          dragging = false;
          document.body.style.cursor = 'default';
          window.removeEventListener('mousemove', onMouseMove);
          window.removeEventListener('mouseup', onMouseUp);
          if (window.onPanelsResized) window.onPanelsResized();
        }
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
      });
    });
  })();

  /* Sección 204: Variable Global del Espacio de Trabajo de Blockly */
  let workspace = null;

  /* Sección 205: Funciones de Utilidad de la Aplicación */
  // ---------- Funciones de la Aplicación ----------
  function currentDefaultSpeed() { const v = Number(document.getElementById("defaultSpeed").value || 100); return isFinite(v) && v > 0 ? v : 100; }
  function showToast(message) { const t = document.getElementById("toast"); t.textContent = message; t.classList.add("show"); setTimeout(() => { t.classList.remove("show"); }, 3000); }
  function getTcpValues() {
    const x = Number(document.getElementById('tcp_x').value) || 0;
    const y = Number(document.getElementById('tcp_y').value) || 0;
    const z = Number(document.getElementById('tcp_z').value) || 0;
    const rx = Number(document.getElementById('tcp_rx').value) || 0;
    const ry = Number(document.getElementById('tcp_ry').value) || 0;
    const rz = Number(document.getElementById('tcp_rz').value) || 0;
    return { x, y, z, rx, ry, rz };
  }

  /* Sección 206: Definición de Bloques Personalizados de Blockly */
  function defineBlocks() {
    Blockly.defineBlocksWithJsonArray([
      // ...existing code...
      { "type": "move_block", "message0": "Mover Articular a X:%1 Y:%2 Z:%3 Velocidad:%4 (%)", "args0": [ { "type": "input_value", "name": "X" }, { "type": "input_value", "name": "Y" }, { "type": "input_value", "name": "Z" }, { "type": "input_value", "name": "SPEED" } ], "previousStatement": null, "nextStatement": null, "colour": 160, "tooltip": "Mueve el robot de un punto a otro de la forma más rápida (trayectoria no lineal)." },
      { "type": "move_linear_block", "message0": "Mover Lineal a X:%1 Y:%2 Z:%3 Velocidad:%4 (mm/s)", "args0": [ { "type": "input_value", "name": "X" }, { "type": "input_value", "name": "Y" }, { "type": "input_value", "name": "Z" }, { "type": "input_value", "name": "SPEED" } ], "previousStatement": null, "nextStatement": null, "colour": 160, "tooltip": "Mueve el robot en línea recta hasta el punto." },
      { "type": "move_circular_block", "message0": "Mover Circular via X:%1 Y:%2 Z:%3 %4 hasta X:%5 Y:%6 Z:%7 %8 Velocidad:%9 (mm/s)", "args0": [ { "type": "input_value", "name": "VIA_X" }, { "type": "input_value", "name": "VIA_Y" }, { "type": "input_value", "name": "VIA_Z" }, { "type": "input_dummy" }, { "type": "input_value", "name": "END_X" }, { "type": "input_value", "name": "END_Y" }, { "type": "input_value", "name": "END_Z" }, { "type": "input_dummy" }, { "type": "input_value", "name": "SPEED" } ], "previousStatement": null, "nextStatement": null, "colour": 160, "tooltip": "Mueve el robot en un arco, pasando por el punto intermedio (vía) hasta el punto final." },
      { "type": "wait_block", "message0": "Esperar %1 segundos", "args0": [ { "type": "input_value", "name": "TIME" } ], "previousStatement": null, "nextStatement": null, "colour": 230 },
      { "type": "set_do_block", "message0": "Poner Salida Digital (DO) %1 en %2", "args0": [ { "type": "field_number", "name": "PIN", "value": 1, "min": 0 }, { "type": "field_dropdown", "name": "STATE", "options": [ [ "ON", "1" ], [ "OFF", "0" ] ] } ], "previousStatement": null, "nextStatement": null, "colour": 60, "tooltip": "Activa o desactiva una salida digital." },
      { "type": "wait_di_block", "message0": "Esperar Entrada Digital (DI) %1 a %2", "args0": [ { "type": "field_number", "name": "PIN", "value": 1, "min": 0 }, { "type": "field_dropdown", "name": "STATE", "options": [ [ "ON", "1" ], [ "OFF", "0" ] ] } ], "previousStatement": null, "nextStatement": null, "colour": 60, "tooltip": "Detiene el programa hasta que la entrada digital especificada alcance el estado deseado." },
      { "type": "if_block", "message0": "Si %1 entonces %2", "args0": [ { "type": "input_value", "name": "COND" }, { "type": "input_statement", "name": "DO" } ], "previousStatement": null, "nextStatement": null, "colour": 120 }, { "type": "loop_block", "message0": "Repetir %1 veces %2", "args0": [ { "type": "input_value", "name": "COUNT" }, { "type": "input_statement", "name": "DO" } ], "previousStatement": null, "nextStatement": null, "colour": 20 }, { "type": "comment_block", "message0": "Comentario %1", "args0": [ { "type": "field_input", "name": "TEXT", "text": "nota" } ], "previousStatement": null, "nextStatement": null, "colour": 300 }, { "type": "variable_set", "message0": "Variable %1 = %2", "args0": [ { "type": "field_input", "name": "VARNAME", "text": "x" }, { "type": "input_value", "name": "VALUE" } ], "previousStatement": null, "nextStatement": null, "colour": 330 }, { "type": "variable_get", "message0": "usar variable %1", "args0": [ { "type": "field_input", "name": "VARNAME", "text": "x" } ], "output": null, "colour": 330 }, { "type": "function_def", "message0": "Función %1 %2 %3", "args0": [ { "type": "field_input", "name": "FUNCNAME", "text": "miFuncion" }, { "type": "input_dummy" }, { "type": "input_statement", "name": "DO" } ], "previousStatement": null, "nextStatement": null, "colour": 290 }, { "type": "function_call", "message0": "Llamar %1", "args0": [ { "type": "field_input", "name": "FUNCNAME", "text": "miFuncion" } ], "previousStatement": null, "nextStatement": null, "colour": 290 }, { "type": "math_number", "message0": "%1", "args0": [ { "type": "field_number", "name": "NUM", "value": 0 } ], "output": null, "colour": 230 },
    
      // ===== ADICIÓN: Bloque Definir Pose (AHORA EN 2 LÍNEAS) =====
      {
        "type": "define_pose",
        "message0": "%1 Nombre: %2 X: %3 Y: %4 Z: %5",
        "args0": [
          { "type": "input_dummy" },
          { "type": "field_input", "name": "NAME", "text": "pose1" },
          { "type": "input_value", "name": "X" },
          { "type": "input_value", "name": "Y" },
          { "type": "input_value", "name": "Z" }
        ],
        "message1": "%1 Rx: %2 Ry: %3 Rz: %4",
        "args1": [
          { "type": "input_dummy" },
          { "type": "input_value", "name": "RX" },
          { "type": "input_value", "name": "RY" },
          { "type": "input_value", "name": "RZ" }
        ],
        "previousStatement": null,
        "nextStatement": null,
        "colour": 120,
        "tooltip": "Define una pose con nombre y valores de posición y orientación."
      }
    ]);
  }
  
  /* Sección 207: Función de Utilidad - Obtener Valor de un Bloque (getVal) */
  function getVal(block, name) {
    const t = block.getInputTargetBlock(name);
    if (!t) {
      // Intenta obtener un valor "shadow" si no hay bloque conectado
      const input = block.getInput(name);
      if (input && input.connection && input.connection.getShadowDom()) {
        const shadow = input.connection.getShadowDom();
        if (shadow.tagName.toLowerCase() === 'block' && shadow.getAttribute('type') === 'math_number') {
          return Number(shadow.querySelector('field[name="NUM"]').textContent);
        }
      }
      return null; // Devuelve null si no hay bloque ni valor
    }
    if (t.type === 'math_number') {
      return Number(t.getFieldValue('NUM'));
    }
    return null; // Devuelve null si hay un bloque pero no es 'math_number'
  }

  /* Sección 208: Conversión de Bloque a JSON (Neutral) */
  function blockToJSON(block) {
    if (!block) return null;
    const obj = { type: block.type };
    if (block.type === CONSTANTS.BLOCK_TYPES.MOVE_J || block.type === CONSTANTS.BLOCK_TYPES.MOVE_L) {
      obj.x = getVal(block, "X");
      obj.y = getVal(block, "Y");
      obj.z = getVal(block, "Z");
      obj.speed = getVal(block, "SPEED");
    } else if (block.type === CONSTANTS.BLOCK_TYPES.MOVE_C) {
      obj.via_x = getVal(block, "VIA_X");
      obj.via_y = getVal(block, "VIA_Y");
      obj.via_z = getVal(block, "VIA_Z");
      obj.end_x = getVal(block, "END_X");
      obj.end_y = getVal(block, "END_Y");
      obj.end_z = getVal(block, "END_Z");
      obj.speed = getVal(block, "SPEED");
    } else if (block.type === CONSTANTS.BLOCK_TYPES.WAIT) {
      obj.time = getVal(block, "TIME");
    }
    else if (block.type === CONSTANTS.BLOCK_TYPES.SET_DO || block.type === CONSTANTS.BLOCK_TYPES.WAIT_DI) {
      obj.pin = block.getFieldValue('PIN');
      obj.state = block.getFieldValue('STATE');
    }

    // ===== ADICIÓN: Serializar define_pose =====
    else if (block.type === 'define_pose') {
      obj.name = block.getFieldValue('NAME');
      obj.x = getVal(block, "X");
      obj.y = getVal(block, "Y");
      obj.z = getVal(block, "Z");
      obj.rx = getVal(block, "RX");
      obj.ry = getVal(block, "RY");
      obj.rz = getVal(block, "RZ");
    }

    if (block.getNextBlock()) {
      obj.next = blockToJSON(block.getNextBlock());
    }
    return obj;
  }

  /* Sección 209: Conversión de Workspace a Programa (Array JSON) */
  function workspaceToProgram() { return workspace ? workspace.getTopBlocks(!0).map(blockToJSON).filter(Boolean) : []; }
  
  /* Sección 210: Funciones de Utilidad (Matemáticas y Advertencias) */
  function dist3(x, y, z) { return Math.sqrt((x || 0) ** 2 + (y || 0) ** 2 + (z || 0) ** 2); }
  function warnIfOutOfReach(robot, x, y, z) { const d = dist3(x, y, z), limit = ROBOT_REACH_LIMITS[robot] || 0; return limit && d > limit ? { d, limit } : null; }

  /* Sección 211: Conversión de Ángulos Euler a Cuaternión (para ABB) */
  function eulerToQuaternion(rx, ry, rz) {
    const degToRad = Math.PI / 180;
    const yaw = rz * degToRad;
    const pitch = ry * degToRad;
    const roll = rx * degToRad;
    const cy = Math.cos(yaw * 0.5);
    const sy = Math.sin(yaw * 0.5);
    const cp = Math.cos(pitch * 0.5);
    const sp = Math.sin(pitch * 0.5);
    const cr = Math.cos(roll * 0.5);
    const sr = Math.sin(roll * 0.5);
    const q = [
      (cr * cp * cy + sr * sp * sy),
      (sr * cp * cy - cr * sp * sy),
      (cr * sp * cy + sr * cp * sy),
      (cr * cp * sy - sr * sp * cy)
    ];
    return q.map(val => Number(val.toFixed(7)));
  }

  /* Sección 212: Lógica de Advertencia de Singularidad (Revisión y Actualización) */
  // ===== INICIO DEL CAMBIO (2/5) =====
  /** Revisa si un valor Y está peligrosamente cerca de 0 */
  function checkSingularityWarning(yValue) {
      if (yValue === null || typeof yValue === 'undefined') {
          return false; // No hay valor, no hay advertencia
      }
      return Math.abs(yValue) < SINGULARITY_THRESHOLD_Y_MM;
  }

  /** Actualiza las advertencias en los bloques de Blockly. 
   Se llama cada vez que algo cambia en el workspace. */
  function updateBlockWarnings() {
      if (!workspace) return;
      const allBlocks = workspace.getAllBlocks(false);
      allBlocks.forEach(block => {
          try {
              if (block.type === CONSTANTS.BLOCK_TYPES.MOVE_L) {
                  const yVal = getVal(block, 'Y');
                  if (checkSingularityWarning(yVal)) {
                      block.setWarningText("🟡 Riesgo de Singularidad: Mover linealmente cerca de Y=0 puede causar un paro protector.");
                  } else {
                      block.setWarningText(null); // Limpiar advertencia
                  }
              } else if (block.type === CONSTANTS.BLOCK_TYPES.MOVE_C) {
                  const viaYVal = getVal(block, 'VIA_Y');
                  const endYVal = getVal(block, 'END_Y');
                  if (checkSingularityWarning(viaYVal) || checkSingularityWarning(endYVal)) {
                      block.setWarningText("🟡 Riesgo de Singularidad: Mover en círculo cerca de Y=0 puede causar un paro protector.");
                  } else {
                      block.setWarningText(null); // Limpiar advertencia
                  }
              }
          } catch (e) {
              // Ignorar errores (ej. si el bloque se está borrando)
          }
      });
  }
  // ===== FIN DEL CAMBIO (2/5) =====

  /* Sección 213: Generador de Código Principal (Router) */
  function generateCodeForSelectedRobot(robot, program, mode) {
    const spd = currentDefaultSpeed();
    const tcp = getTcpValues();
    
    /* Sección 214: Generador de Código - Modo Educativo */
    if (mode === CONSTANTS.MODES.EDUCATIONAL) {
      let lines = [`// Modo educativo para ${robot}`];
      lines.push(`// TCP: { X: ${tcp.x}, Y: ${tcp.y}, Z: ${tcp.z}, Rx: ${tcp.rx}, Ry: ${tcp.ry}, Rz: ${tcp.rz} }`);
      function emit(instr) {
        if (!instr) return;
        const w = warnIfOutOfReach(robot, instr.x, instr.y, instr.z);
        if (w) { lines.push(`// ⚠ ADVERTENCIA: Punto (X: ${instr.x}, Y: ${instr.y}, Z: ${instr.z}) está a ${w.d.toFixed(0)}mm, fuera del límite de ${w.limit}mm.`); }
        
        // ===== INICIO DEL CAMBIO (3/5) =====
        if (instr.type === CONSTANTS.BLOCK_TYPES.MOVE_L) {
            if (checkSingularityWarning(instr.y)) {
                lines.push(`// 🟡 ADVERTENCIA DE SINGULARIDAD: Mover linealmente cerca de Y=0.`);
            }
            lines.push(`Mover Lineal a (X: ${instr.x ?? 0}, Y: ${instr.y ?? 0}, Z: ${instr.z ?? 0}) a ${instr.speed ?? spd} mm/s`);
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.MOVE_J) {
            lines.push(`Mover Articular a (X: ${instr.x ?? 0}, Y: ${instr.y ?? 0}, Z: ${instr.z ?? 0}) al ${instr.speed ?? spd}%`);
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.MOVE_C) {
            const w_via = warnIfOutOfReach(robot, instr.via_x, instr.via_y, instr.via_z);
            if (w_via) { lines.push(`// ⚠ ADVERTENCIA (Vía): Punto (X: ${instr.via_x}, Y: ${instr.via_y}, Z: ${instr.via_z}) está a ${w_via.d.toFixed(0)}mm, fuera del límite de ${w_via.limit}mm.`); }
            const w_end = warnIfOutOfReach(robot, instr.end_x, instr.end_y, instr.end_z);
            if (w_end) { lines.push(`// ⚠ ADVERTENCIA (Fin): Punto (X: ${instr.end_x}, Y: ${instr.end_y}, Z: ${instr.end_z}) está a ${w_end.d.toFixed(0)}mm, fuera del límite de ${w_end.limit}mm.`); }
            
            if (checkSingularityWarning(instr.via_y) || checkSingularityWarning(instr.end_y)) {
                lines.push(`// 🟡 ADVERTENCIA DE SINGULARIDAD: Mover en círculo cerca de Y=0.`);
            }
            lines.push(`Mover Circular via (X: ${instr.via_x ?? 0}, Y: ${instr.via_y ?? 0}, Z: ${instr.via_z ?? 0}) hasta (X: ${instr.end_x ?? 0}, Y: ${instr.end_y ?? 0}, Z: ${instr.end_z ?? 0}) a ${instr.speed ?? spd} mm/s`);
        // ===== FIN DEL CAMBIO (3/5) =====
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.WAIT) {
          lines.push(`Esperar ${instr.time || 1} segundos`);
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.SET_DO) {
          lines.push(`Poner Salida ${instr.pin} en ${instr.state == 1 ? 'ON' : 'OFF'}`);
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.WAIT_DI) {
          lines.push(`Esperar Entrada ${instr.pin} a estado ${instr.state == 1 ? 'ON' : 'OFF'}`);
        }
        emit(instr.next);
      }
      program.forEach(emit);
      return lines.join("\n");
    }

    /* Sección 215: Generador de Código - UR3e (Modo Industrial) */
    if (robot === CONSTANTS.ROBOTS.UR3E) {
      let lines = ['def program():'];
      const tcp_x_m = (tcp.x / 1000).toFixed(5);
      const tcp_y_m = (tcp.y / 1000).toFixed(5);
      const tcp_z_m = (tcp.z / 1000).toFixed(5);
      const tcp_rx_rad = (tcp.rx * Math.PI / 180).toFixed(5);
      const tcp_ry_rad = (tcp.ry * Math.PI / 180).toFixed(5);
      const tcp_rz_rad = (tcp.rz * Math.PI / 180).toFixed(5);
      lines.push(` set_tcp(p[${tcp_x_m}, ${tcp_y_m}, ${tcp_z_m}, ${tcp_rx_rad}, ${tcp_ry_rad}, ${tcp_rz_rad}])`);
      lines.push(` set_payload(0.0)`); // Añadido por seguridad, asume 0kg si no se define
      
      function gen(instr) {
        if (!instr) return;
        if (instr.type === CONSTANTS.BLOCK_TYPES.MOVE_J || instr.type === CONSTANTS.BLOCK_TYPES.MOVE_L) {
          const w = warnIfOutOfReach(robot, instr.x, instr.y, instr.z);
          w && (lines.push(` # ⚠ WARNING: Punto fuera de alcance (${w.d.toFixed(0)}mm > ${w.limit}mm)`));
          
          const x_m = (instr.x / 1000).toFixed(5);
          const y_m = (instr.y / 1000).toFixed(5);
          const z_m = (instr.z / 1000).toFixed(5);
          
          if (instr.type === CONSTANTS.BLOCK_TYPES.MOVE_J) {
            const speed_pct = (instr.speed ?? spd) / 100.0;
            lines.push(` movej(p[${x_m}, ${y_m}, ${z_m}, ${tcp_rx_rad}, ${tcp_ry_rad}, ${tcp_rz_rad}], a=1.4, v=${speed_pct.toFixed(2)})`);
          } else { // MOVE_L
            // ===== INICIO DEL CAMBIO (4/5) =====
            if (checkSingularityWarning(instr.y)) {
                lines.push(` # 🟡 ADVERTENCIA: movel cerca de Y=0. ¡Riesgo de singularidad!`);
            }
            // ===== FIN DEL CAMBIO (4/5) =====
            const speed_ms = ( (instr.speed ?? spd) / 1000.0 ).toFixed(3);
            lines.push(` movel(p[${x_m}, ${y_m}, ${z_m}, ${tcp_rx_rad}, ${tcp_ry_rad}, ${tcp_rz_rad}], a=1.2, v=${speed_ms})`);
          }
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.MOVE_C) {
          lines.push(` # movec no implementado en este generador simple`);
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.WAIT) {
          lines.push(` sleep(${instr.time || 1})`);
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.SET_DO) {
          const state = instr.state == 1 ? 'True' : 'False';
          lines.push(` set_standard_digital_out(${instr.pin}, ${state})`);
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.WAIT_DI) {
          const state = instr.state == 1 ? 'True' : 'False';
          lines.push(` while (get_standard_digital_in(${instr.pin}) != ${state}):`);
          lines.push(` sleep(0.01)`);
          lines.push(` end`);
        }
        gen(instr.next);
      }
      program.forEach(gen);
      lines.push('end');
      lines.push('');
      lines.push('program()'); // Llama al programa
      return lines.join('\n');
    }

    /* Sección 216: Generador de Código - ABB IRC5 (Modo Industrial) */
    if (robot === CONSTANTS.ROBOTS.ABB) {
      const quaternion = eulerToQuaternion(tcp.rx, tcp.ry, tcp.rz);
      const q_str = quaternion.join(',');
      let header = "MODULE MainModule\n";
      header += ` PERS tooldata tool_tcp:=[TRUE,[[${tcp.x.toFixed(2)},${tcp.y.toFixed(2)},${tcp.z.toFixed(2)}],[${q_str}]],[0.001,[0,0,0.001],[1,0,0,0],0,0,0]];\n`; // Asume 1g de masa, CoG en 0,0,0.001
      header += " PROC main()\n";
      
      let consts = ""; // Para definiciones de robtarget
      let bodyPath = ""; // Para secuencia de movimiento
      let pcount = 1;
      
      const abbSpeedToken = (speed_mms, isLinear) => {
        const v = speed_mms || spd;
        if (isLinear) return `v${Math.max(5, v.toFixed(0))}`; // ej: v100 (mm/s)
        return `v${Math.max(100, (v*20).toFixed(0))}`; // Convierte % a mm/s (aprox)
      };

      function gen(instr) {
        if (!instr) return;
        if (instr.type === CONSTANTS.BLOCK_TYPES.MOVE_J) {
          const name = `p${pcount++}`;
          const w = warnIfOutOfReach(robot, instr.x, instr.y, instr.z);
          w && (bodyPath += ` ! ⚠ WARNING: Fuera de alcance\n`);
          consts += ` CONST robtarget ${name}:=[[${(instr.x || 0).toFixed(2)},${(instr.y || 0).toFixed(2)},${(instr.z || 0).toFixed(2)}],[0,1,0,0],[0,0,0,0],[9E9,9E9,9E9,9E9,9E9,9E9]];\n`; // [0,1,0,0] es q_goal (ignorado por MoveJ)
          bodyPath += ` MoveJ ${name}, ${abbSpeedToken(instr.speed, false)}, z50, tool_tcp\\WObj:=wobj0;\n`; // z50 = zona media
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.MOVE_L) {
          const name = `p${pcount++}`;
          const w = warnIfOutOfReach(robot, instr.x, instr.y, instr.z);
          w && (bodyPath += ` ! ⚠ WARNING: Fuera de alcance\n`);
          // ===== INICIO DEL CAMBIO (5/5) =====
          if (checkSingularityWarning(instr.y)) {
              bodyPath += ` ! 🟡 ADVERTENCIA: movel cerca de Y=0. ¡Riesgo de singularidad!\n`;
          }
          // ===== FIN DEL CAMBIO (5/5) =====
          consts += ` CONST robtarget ${name}:=[[${(instr.x || 0).toFixed(2)},${(instr.y || 0).toFixed(2)},${(instr.z || 0).toFixed(2)}],[0,1,0,0],[0,0,0,0],[9E9,9E9,9E9,9E9,9E9,9E9]];\n`;
          bodyPath += ` MoveL ${name}, ${abbSpeedToken(instr.speed ?? spd, true)}, z50, tool_tcp\\WObj:=wobj0;\n`;
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.MOVE_C) {
          const via_name = `p${pcount++}`;
          const end_name = `p${pcount++}`;
          const w_via = warnIfOutOfReach(robot, instr.via_x, instr.via_y, instr.via_z);
          w_via && (bodyPath += ` ! ⚠ WARNING: Pto Vía Fuera de alcance\n`);
          const w_end = warnIfOutOfReach(robot, instr.end_x, instr.end_y, instr.end_z);
          w_end && (bodyPath += ` ! ⚠ WARNING: Pto Final Fuera de alcance\n`);
          
          // ===== INICIO DEL CAMBIO (5/5) =====
          if (checkSingularityWarning(instr.via_y) || checkSingularityWarning(instr.end_y)) {
              bodyPath += ` ! 🟡 ADVERTENCIA: movec cerca de Y=0. ¡Riesgo de singularidad!\n`;
          }
          // ===== FIN DEL CAMBIO (5/5) =====
          
          consts += ` CONST robtarget ${via_name}:=[[${(instr.via_x || 0).toFixed(2)},${(instr.via_y || 0).toFixed(2)},${(instr.via_z || 0).toFixed(2)}],[0,1,0,0],[0,0,0,0],[9E9,9E9,9E9,9E9,9E9,9E9]];\n`;
          consts += ` CONST robtarget ${end_name}:=[[${(instr.end_x || 0).toFixed(2)},${(instr.end_y || 0).toFixed(2)},${(instr.end_z || 0).toFixed(2)}],[0,1,0,0],[0,0,0,0],[9E9,9E9,9E9,9E9,9E9,9E9]];\n`;
          bodyPath += ` MoveC ${via_name}, ${end_name}, ${abbSpeedToken(instr.speed ?? spd, true)}, z50, tool_tcp\\WObj:=wobj0;\n`;
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.WAIT) {
          bodyPath += ` WaitTime ${instr.time || 1};\n`;
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.SET_DO) {
          const state = instr.state == 1 ? '1' : '0';
          bodyPath += ` SetDO do${instr.pin}, ${state};\n`; // Asume que las DO se llaman do1, do2...
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.WAIT_DI) {
          const state = instr.state == 1 ? '1' : '0';
          bodyPath += ` WaitDI di${instr.pin}, ${state};\n`; // Asume que las DI se llaman di1, di2...
        }
        gen(instr.next);
      }
      program.forEach(gen);
      return header + consts + bodyPath + " ENDPROC\nENDMODULE\n";
    }

    /* Sección 217: Generador de Código - Fanuc (Modo Industrial) */
    if (robot === CONSTANTS.ROBOTS.FANUC) {
      let header = "/PROG  MAIN_PROG\n/ATTR\n/MN\n";
      let body = "";
      let pos = "/POS\n";
      let pcount = 1;
      
      // TCP (Tool Frame 1)
      pos += `UT:1   (X=${(tcp.x).toFixed(1)}, Y=${(tcp.y).toFixed(1)}, Z=${(tcp.z).toFixed(1)}, W=${(tcp.rz).toFixed(1)}, P=${(tcp.ry).toFixed(1)}, R=${(tcp.rx).toFixed(1)})\n`;
      body += ` 1:  UFRAME_NUM=0 ;\n`;
      body += ` 2:  UTOOL_NUM=1 ;\n`;
      
      function gen(instr, index) {
        if (!instr) return;
        if(instr.type === CONSTANTS.BLOCK_TYPES.MOVE_J){
          const w = warnIfOutOfReach(robot, instr.x, instr.y, instr.z);
          w && (body += ` ! ⚠ WARNING: Fuera de alcance\n`);
          body += ` ${index+3}:J P[${pcount}] ${Math.round(instr.speed ?? spd)}% FINE ;\n`;
          pos += `P[${pcount}]{X=${(instr.x || 0).toFixed(1)}, Y=${(instr.y || 0).toFixed(1)}, Z=${(instr.z || 0).toFixed(1)}, W=0.0, P=0.0, R=0.0};\n`;
          pcount++;
        } else if(instr.type === CONSTANTS.BLOCK_TYPES.MOVE_L){
          const w = warnIfOutOfReach(robot, instr.x, instr.y, instr.z);
          w && (body += ` ! ⚠ WARNING: Fuera de alcance\n`);
          
          // ===== INICIO DEL CAMBIO (5/5) =====
          if (checkSingularityWarning(instr.y)) {
              body += ` ! 🟡 ADVERTENCIA: movel cerca de Y=0. ¡Riesgo de singularidad!\n`;
          }
          // ===== FIN DEL CAMBIO (5/5) =====
          
          body += ` ${index+3}:L P[${pcount}] ${Math.round(instr.speed ?? spd)}mm/sec FINE ;\n`;
          pos += `P[${pcount}]{X=${(instr.x || 0).toFixed(1)}, Y=${(instr.y || 0).toFixed(1)}, Z=${(instr.z || 0).toFixed(1)}, W=0.0, P=0.0, R=0.0};\n`;
          pcount++;
        } else if(instr.type === CONSTANTS.BLOCK_TYPES.MOVE_C){
          const w_via = warnIfOutOfReach(robot, instr.via_x, instr.via_y, instr.via_z);
          w_via && (body += ` ! ⚠ WARNING: Pto Vía Fuera de alcance\n`);
          const w_end = warnIfOutOfReach(robot, instr.end_x, instr.end_y, instr.end_z);
          w_end && (body += ` ! ⚠ WARNING: Pto Final Fuera de alcance\n`);

          // ===== INICIO DEL CAMBIO (5/5) =====
          if (checkSingularityWarning(instr.via_y) || checkSingularityWarning(instr.end_y)) {
              body += ` ! 🟡 ADVERTENCIA: movec cerca de Y=0. ¡Riesgo de singularidad!\n`;
          }
          // ===== FIN DEL CAMBIO (5/5) =====
          
          const via_p = pcount++;
          const end_p = pcount++;
          body += ` ${index+3}:C P[${via_p}] P[${end_p}] ${Math.round(instr.speed ?? spd)}mm/sec FINE ;\n`;
          pos += `P[${via_p}]{X=${(instr.via_x || 0).toFixed(1)}, Y=${(instr.via_y || 0).toFixed(1)}, Z=${(instr.via_z || 0).toFixed(1)}, W=0.0, P=0.0, R=0.0};\n`;
          pos += `P[${end_p}]{X=${(instr.end_x || 0).toFixed(1)}, Y=${(instr.end_y || 0).toFixed(1)}, Z=${(instr.end_z || 0).toFixed(1)}, W=0.0, P=0.0, R=0.0};\n`;
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.WAIT) {
          body += ` ${index+3}:  WAIT ${(instr.time || 1).toFixed(2)} SEC ;\n`;
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.SET_DO) {
           const state = instr.state == 1 ? 'ON' : 'OFF';
           body += ` ${index+3}:  DO[${instr.pin}]=${state} ;\n`;
        } else if (instr.type === CONSTANTS.BLOCK_TYPES.WAIT_DI) {
           const state = instr.state == 1 ? 'ON' : 'OFF';
           body += ` ${index+3}:  WAIT DI[${instr.pin}]=${state} ;\n`;
        }
        
        let i = index;
        if (instr.next) {
          i = gen(instr.next, index + 1);
        }
        return i;
      }
      program.forEach((p, idx) => gen(p, idx)); // Asume una estructura plana por ahora
      
      return header + body + "\n/END\n" + pos + "\n/END\n";
    }
    
    return "// Robot no soportado para modo industrial //";
  }

  /* Sección 218: Función Principal de Actualización de Salidas */
  function updateOutputs() {
    try {
      const robot = document.getElementById("robotSelect").value;
      const mode = document.getElementById("modeSelect").value;
      const program = workspaceToProgram();
      
      // 1. Actualizar JSON
      document.getElementById("jsonOutput").textContent = JSON.stringify(program, null, 2);
      
      // 2. Actualizar Código Educativo
      document.getElementById("codeEducativo").textContent = generateCodeForSelectedRobot(robot, program, CONSTANTS.MODES.EDUCATIONAL);
      
      // 3. Actualizar Código Industrial
      document.getElementById("codeIndustrial").textContent = generateCodeForSelectedRobot(robot, program, CONSTANTS.MODES.INDUSTRIAL);
      
      // 4. Actualizar Encabezado del Robot
      document.getElementById("robotHeader").textContent = `Robot: ${robot}`;

      // 5. Actualizar Advertencias en Bloques
      // ===== INICIO DEL CAMBIO (BLOQUE MOVIDO) =====
      updateBlockWarnings();
      // ===== FIN DEL CAMBIO (BLOQUE MOVIDO) =====
      
    } catch (e) {
      console.error("Error al actualizar:", e);
      document.getElementById("codeIndustrial").textContent = `Error al generar código:\n${e.message}`;
    }
  }

  /* Sección 219: Manejador de Redimensionamiento de Paneles */
  window.onPanelsResized = function() {
    try {
      workspace && Blockly.svgResize(workspace);
    } catch (e) { }
  };

  /* Sección 220: Inicialización Principal (Definir bloques e Inyectar Blockly) */
  // --- Inicialización Principal ---
  defineBlocks();
  workspace = Blockly.inject('blocklyDiv', {
    toolbox: document.getElementById('toolbox'),
    scrollbars: true,
    trashcan: true,
    zoom: { controls: true, wheel: true }
  });

  /* Sección 221: Listener de Cambios del Workspace de Blockly */
  // Modificamos el listener principal para que se ejecute en todos los eventos y actualice las advertencias
  workspace.addChangeListener((event) => {
    // Filtramos eventos de UI puros (como zoom, clic) que no cambian la lógica
    if (event.type == Blockly.Events.UI) {
      return;
    }
    try {
      updateOutputs();
    } catch (e) { }
  });

  /* Sección 222: Carga de XML de Ejemplo al Iniciar */
  // XML de ejemplo (con el nuevo bloque move_linear_block y un caso y=0)
  const exampleXML = `<xml xmlns="https://developers.google.com/blockly/xml"><block type="move_block" x="20" y="20"><value name="X"><shadow type="math_number"><field name="NUM">0</field></shadow></value><value name="Y"><shadow type="math_number"><field name="NUM">300</field></shadow></value><value name="Z"><shadow type="math_number"><field name="NUM">150</field></shadow></value><value name="SPEED"><shadow type="math_number"><field name="NUM">50</field></shadow></value><next><block type="move_linear_block"><value name="X"><shadow type="math_number"><field name="NUM">0</field></shadow></value><value name="Y"><shadow type="math_number"><field name="NUM">400</field></shadow></value><value name="Z"><shadow type="math_number"><field name="NUM">150</field></shadow></value><value name="SPEED"><shadow type="math_number"><field name="NUM">100</field></shadow></value><next><block type="wait_block"><value name="TIME"><shadow type="math_number"><field name="NUM">1</field></shadow></value><next><block type="move_linear_block"><value name="X"><shadow type="math_number"><field name="NUM">0</field></shadow></value><value name="Y"><shadow type="math_number"><field name="NUM">0</field></shadow></value><value name="Z"><shadow type="math_number"><field name="NUM">150</field></shadow></value><value name="SPEED"><shadow type="math_number"><field name="NUM">100</field></shadow></value></block></next></block></next></block></next></block></xml>`;
  try {
    const xml = Blockly.utils.xml.textToDom(exampleXML);
    Blockly.Xml.domToWorkspace(xml, workspace);
  } catch (e) { console.error("Error al cargar XML de ejemplo", e); }
  
  /* Sección 223: Actualización Inicial de Salidas */
  updateOutputs(); // Primera ejecución al cargar

  /* Sección 224: Listeners de Eventos de la UI (Controles) */
  // --- Listeners de UI ---
  document.getElementById('robotSelect').addEventListener('change', updateOutputs);
  document.getElementById('modeSelect').addEventListener('change', updateOutputs);
  document.getElementById('defaultSpeed').addEventListener('input', updateOutputs);
  document.getElementById('tcp_x').addEventListener('input', updateOutputs);
  document.getElementById('tcp_y').addEventListener('input', updateOutputs);
  document.getElementById('tcp_z').addEventListener('input', updateOutputs);
  document.getElementById('tcp_rx').addEventListener('input', updateOutputs);
  document.getElementById('tcp_ry').addEventListener('input', updateOutputs);
  document.getElementById('tcp_rz').addEventListener('input', updateOutputs);

  /* Sección 225: Listener del Botón de Copiar */
  document.getElementById('copyBtn').addEventListener('click', async () => { const robot = document.getElementById("robotSelect").value, mode = document.getElementById("modeSelect").value, code = generateCodeForSelectedRobot(robot, workspaceToProgram(), mode); try { await navigator.clipboard.writeText(code); showToast("¡Código copiado al portapapeles!"); } catch (e) { showToast("Error al copiar: " + e.message); } });

  /* Sección 226: Listener del Botón de Simulación */
  // Tu lógica para el botón del simulador (código original sin cambios)
  document.getElementById('simulateBtn').addEventListener('click', () => {
    const program = workspaceToProgram();

    // Convertimos la estructura de objetos anidados a un array plano.
    // Esto es más seguro para pasar entre páginas.
    const flatProgram = [];
    function flatten(block) {
      if (!block) return;
      const { next, ...rest } = block; // Separa el bloque actual de su "siguiente"
      flatProgram.push(rest);          // Añade el bloque actual al array
      flatten(next);                   // Llama recursivamente a la función para el siguiente
    }
    program.forEach(flatten);

    if (flatProgram.length === 0) {
        showToast("No hay bloques para simular.");
        return;
    }

    // Guardamos el programa (ya plano) en el almacenamiento local
    localStorage.setItem('robotProgramForSimulation', JSON.stringify(flatProgram));

    // Abrimos la página del simulador en una nueva pestaña
    window.open('simulator.html', '_blank');
  });
});