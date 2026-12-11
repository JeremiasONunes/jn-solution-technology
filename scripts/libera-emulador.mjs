import { execFileSync } from "node:child_process";

/*
  Mata emulador que sobrou de uma execução anterior.

  No Windows o `emulators:exec` anuncia "exited upon receiving signal: SIGINT"
  e o processo Java continua vivo, segurando a porta. Sem isto o `npm test`
  falha em toda segunda execução com "port taken", e o erro não diz o motivo.

  Só mata processo cuja linha de comando cita o JAR do emulador. Porta ocupada
  por outra coisa é avisada e mantida: 8080 é porta popular, e derrubar o
  servidor de outra pessoa para rodar teste seria pior que o problema.
*/

const PORTAS = [8080, 9099, 4400, 9150];
const ASSINATURAS = ["cloud-firestore-emulator", "firebase-tools", "emulator"];

const roda = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
};

/** PIDs ouvindo na porta, por plataforma. */
function ouvindoEm(porta) {
  if (process.platform === "win32") {
    const saida = roda("netstat", ["-ano"]);
    return [
      ...new Set(
        saida
          .split("\n")
          .filter((l) => l.includes("LISTENING") && new RegExp(`[:.]${porta}\\s`).test(l))
          .map((l) => l.trim().split(/\s+/).at(-1))
          .filter((pid) => pid && pid !== "0"),
      ),
    ];
  }
  return roda("lsof", ["-ti", `:${porta}`, "-sTCP:LISTEN"]).split("\n").filter(Boolean);
}

/** Linha de comando do processo, para confirmar que é o emulador. */
function linhaDeComando(pid) {
  if (process.platform === "win32") {
    return roda("powershell", [
      "-NoProfile",
      "-Command",
      `(Get-CimInstance Win32_Process -Filter "ProcessId = ${pid}").CommandLine`,
    ]);
  }
  return roda("ps", ["-p", pid, "-o", "command="]);
}

let mortos = 0;
for (const porta of PORTAS) {
  for (const pid of ouvindoEm(porta)) {
    const cmd = linhaDeComando(pid).toLowerCase();
    if (!ASSINATURAS.some((a) => cmd.includes(a))) {
      console.warn(`[emulador] porta ${porta} ocupada pelo PID ${pid}, que não é o emulador — mantido.`);
      continue;
    }
    try {
      process.kill(Number(pid), "SIGKILL");
      console.log(`[emulador] porta ${porta} liberada (PID ${pid} era sobra de execução anterior).`);
      mortos += 1;
    } catch {
      console.warn(`[emulador] não consegui encerrar o PID ${pid} na porta ${porta}.`);
    }
  }
}
if (mortos) await new Promise((r) => setTimeout(r, 1500));
