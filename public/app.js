const $ = (id) => document.getElementById(id);

// categorias
let filtro = "";
let estado = "carregando";
const detectar = (url) => {
  const h = new URL(url).hostname;
  if (h.includes("pornhub")) return "pornhub";
  if (h.includes("xred")) return "xred";
  if (h.includes("eporner")) return "eporner";
  if (/(^|\.)(twitter|x)\.com$/.test(h)) return "twitter";
  return "";
};
// texto da área vazia; enquanto carrega, os pontinhos piscam
let piscar;
const escreverVazio = () => {
  if (estado === "carregando") {
    if (piscar) return;
    $("vazio").innerHTML = 'Carregando links<span class="ponto">.</span><span class="ponto">.</span><span class="ponto">.</span>';
    piscar = gsap.fromTo(".ponto", { opacity: 0.15 }, { opacity: 1, duration: 0.4, stagger: { each: 0.2, repeat: -1, yoyo: true } });
    return;
  }
  piscar?.kill();
  $("vazio").textContent = estado === "erro" ? "Não foi possível carregar os links." : "Nenhum link aqui ainda. Cole o primeiro acima.";
};
const atualizarVazio = () => {
  let visiveis = 0;
  for (const li of $("lista").children) {
    const mostra = !filtro || li.dataset.categoria === filtro;
    li.classList.toggle("hidden", !mostra);
    if (mostra) visiveis++;
  }
  escreverVazio();
  $("vazio").classList.toggle("hidden", visiveis > 0);
};

// apaga o aviso depois de 3 segundos
let timerAviso;
new MutationObserver(() => {
  clearTimeout(timerAviso);
  if ($("aviso").textContent === "Salvando...") return;
  timerAviso = setTimeout(() => ($("aviso").textContent = ""), 3000);
}).observe($("aviso"), { childList: true });

function criarCard(link) {
  const li = document.createElement("li");
  li.className = "caixa flex flex-col sm:flex-row gap-4 sm:gap-7 rounded-2xl p-4 sm:p-6";
  li.style.boxShadow = "0 0 18px #ff7a0055";
  li.dataset.categoria = link.categoria || detectar(link.url);
  li.innerHTML = `
    <img alt="" class="w-full sm:w-52 h-40 sm:h-44 shrink-0 object-contain rounded-xl bg-black/40">
    <div class="flex-1 min-w-0 flex flex-col">
      <div class="nome-canal mb-2 text-lg font-bold text-[#ff8a00] break-words"></div>
      <h2 class="font-bold text-xl sm:text-2xl lg:text-3xl line-clamp-2 break-words"></h2>
      <p class="mt-3 truncate text-lg text-neutral-300"></p>
      <div class="mt-auto pt-4 flex flex-wrap items-center gap-3">
        <span class="data mr-auto text-neutral-300"></span>
        <a target="_blank" rel="noopener noreferrer" aria-label="Abrir" title="Abrir" class="caixa rounded-full p-3"><svg class="w-6 h-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></a>
        <button type="button" aria-label="Copiar" title="Copiar" class="copiar caixa rounded-full p-3"><svg class="w-6 h-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H3V3h12v2"/></svg></button>
        <button type="button" aria-label="Remover" title="Remover" class="remover caixa rounded-full p-3 text-red-500"><svg class="w-6 h-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 11v6M14 11v6"/></svg></button>
      </div>
    </div>`;
  li.querySelector("a").href = link.url;
  li.querySelector("img").src = link.imagem;
  if (!link.imagem || link.imagem.includes("s2/favicons")) {
    const img = li.querySelector("img");
    const letra = Array.from(link.titulo || "?")[0].toUpperCase().replace(/[<&]/, "?");
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 208 176'><rect width='208' height='176' fill='#1c1210'/><circle cx='104' cy='88' r='56' fill='#ff7a00'/><text x='104' y='110' text-anchor='middle' font-family='Arial' font-size='64' font-weight='bold' fill='#fff'>" + letra + "</text></svg>";
    const capa = "data:image/svg+xml," + encodeURIComponent(svg);
    try {
      const site = new URL(link.url || link.link || link.href).hostname;
      img.onerror = () => { img.onerror = null; img.style.padding = "0"; img.src = capa; };
      img.style.objectFit = "contain";
      img.style.padding = "32px";
      img.src = "https://www.google.com/s2/favicons?sz=128&domain=" + site;
    } catch {
      img.src = capa;
    }
  } // fim-logo
  li.querySelector("h2").textContent = link.titulo.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
  li.querySelector("p").textContent = link.url;
  li.querySelector(".data").textContent = "Adicionado em: " + new Date(link.criado_em).toLocaleDateString("pt-BR");
  li.querySelector(".copiar").onclick = async () => {
    await navigator.clipboard.writeText(link.url);
    $("aviso").textContent = "Link copiado.";
  };

  // nome do canal em cima do título: clique para escrever ou trocar
  const canal = li.querySelector(".nome-canal");
  const mostrar = (nome) => (canal.textContent = nome || "+ Nome do canal");
  mostrar(link.canal);
  canal.style.cursor = "pointer";
  const salvarCanal = async (nome) => {
    try {
      const r = await fetch(`/api/links/${link.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canal: nome }),
      });
      if (!r.ok) throw new Error();
      link.canal = (await r.json()).canal;
      mostrar(link.canal);
      $("aviso").textContent = "Nome do canal salvo.";
      return true;
    } catch {
      $("aviso").textContent = "Não foi possível salvar o nome do canal.";
      return false;
    }
  };
  // Enter ou clicar fora salva, Esc cancela
  canal.contentEditable = "true";
  canal.onfocus = () => {
    if (!link.canal) canal.textContent = "";
  };
  canal.onkeydown = (e) => {
    if (e.key === "Escape") canal.textContent = link.canal || "";
    if (e.key === "Enter" || e.key === "Escape") {
      e.preventDefault();
      canal.blur();
    }
  };
  canal.onblur = async () => {
    const nome = canal.textContent.trim().slice(0, 80);
    if (nome === (link.canal || "") || !(await salvarCanal(nome))) mostrar(link.canal);
  };
  // usados pela caixinha "Nome do canal" do topo
  li.previa = (nome) => mostrar(nome || link.canal);
  li.salvarCanal = salvarCanal;
  li.semNome = () => !link.canal;

  li.querySelector(".remover").onclick = async (e) => {
    // o primeiro clique só pede confirmação; o segundo remove
    const botao = e.currentTarget;
    if (!botao.classList.contains("bg-red-900")) {
      botao.classList.add("bg-red-900");
      botao.style.background = "#7f1d1d";
      $("aviso").textContent = "Clique na lixeira de novo para remover.";
      setTimeout(() => {
        botao.classList.remove("bg-red-900");
        botao.style.background = "";
      }, 3000);
      return;
    }
    try {
      const r = await fetch(`/api/links/${link.id}`, { method: "DELETE" });
      if (!r.ok) throw new Error();
      gsap.to(li, { scale: 0.8, opacity: 0, duration: 0.3, onComplete: () => { li.remove(); atualizarVazio(); } });
    } catch {
      $("aviso").textContent = "Não foi possível remover.";
    }
  };
  return li;
}

const lerFoto = (arquivo) => new Promise((ok, falha) => {
  const leitor = new FileReader();
  leitor.onload = () => ok(leitor.result);
  leitor.onerror = falha;
  leitor.readAsDataURL(arquivo);
});

// Caixinha do topo com o link vazio: o nome vai para o card mais recente sem nome
const cardSemNome = () => {
  const card = $("lista").querySelector("li:not(.hidden)");
  return !$("url").value.trim() && card?.semNome() ? card : null;
};

$("canal").addEventListener("input", () => cardSemNome()?.previa($("canal").value.trim()));
$("canal").addEventListener("change", async () => {
  const nome = $("canal").value.trim();
  if (nome && (await cardSemNome()?.salvarCanal(nome))) $("canal").value = "";
});
$("canal").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || $("url").value.trim()) return;
  e.preventDefault();
  $("canal").blur();
});

// menu de categorias
$("menu").onclick = (e) => {
  const botao = e.target.closest("button");
  if (!botao) return;
  filtro = botao.dataset.cat;
  for (const b of $("menu").children) b.setAttribute("aria-pressed", b === botao);
  atualizarVazio();
  gsap.fromTo("#lista>li:not(.hidden)", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: "power2.out", overwrite: true, clearProps: "transform,opacity" });
};

// miniatura da foto escolhida
const limparPrevia = () => {
  $("previa").classList.add("hidden");
  $("previa").removeAttribute("src");
};
$("foto").addEventListener("change", () => {
  const arquivo = $("foto").files[0];
  if (!arquivo) return limparPrevia();
  $("previa").src = URL.createObjectURL(arquivo);
  $("previa").classList.remove("hidden");
});
$("form").addEventListener("reset", limparPrevia);

$("form").onsubmit = async (e) => {
  e.preventDefault();
  let url = $("url").value.trim();
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  const arquivo = $("foto").files[0];
  if (arquivo?.size > 3 * 1024 * 1024) return ($("aviso").textContent = "A foto passa de 3 MB.");

  $("salvar").disabled = true;
  $("aviso").textContent = "Salvando...";
  try {
    const foto = arquivo ? await lerFoto(arquivo) : null;
    const r = await fetch("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, foto, canal: $("canal").value, categoria: filtro }),
    });
    const dados = await r.json();
    if (!r.ok) throw new Error(dados.erro);
    const card = criarCard(dados);
    $("lista").prepend(card);
    gsap.from(card, { y: -30, opacity: 0, duration: 0.5, ease: "back.out(1.7)" });
    e.target.reset();
    $("aviso").textContent = "Link salvo.";
    atualizarVazio();
  } catch (erro) {
    $("aviso").textContent = erro.message || "Não foi possível salvar.";
  } finally {
    $("salvar").disabled = false;
  }
};

atualizarVazio(); // mostra "Carregando links..."
fetch("/api/links")
  .then(async (r) => {
    const dados = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(dados)) throw new Error(dados.erro || "Erro " + r.status + " ao carregar os links.");
    $("lista").append(...dados.map(criarCard));
    estado = "pronto";
    atualizarVazio();
  })
  .catch((erro) => {
    console.error(erro);
    estado = "erro";
    atualizarVazio();
  });