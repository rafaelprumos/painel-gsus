// ==UserScript==
// @name         GSUS - Painel Central
// @namespace    http://tampermonkey.net/
// @version      10.50
// @description  Agenda Semanal compacta, auto-preenchimento de evolução, protocolos e documentos
// @updateURL    https://gist.githubusercontent.com/rafaelprumos/442eaad53bb7fb4c7711606ddfe5d50e/raw/gsus-painel-central.user.js
// @downloadURL  https://gist.githubusercontent.com/rafaelprumos/442eaad53bb7fb4c7711606ddfe5d50e/raw/gsus-painel-central.user.js
// @match        https://gsus.pr.gov.br/gsus-integrado/*
// @require      https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      www.transparencia.pr.gov.br
// @connect      generativelanguage.googleapis.com
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      gist.githubusercontent.com
// @connect      raw.githubusercontent.com
// @match        https://web.whatsapp.com/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addValueChangeListener
// @grant        window.focus
// @grant        GM_openInTab
// @grant        GM_info
// ==/UserScript==

(function() {
    'use strict';

    // =========================================================================
    // PONTE INSTANTÂNEA GSUS <-> WHATSAPP WEB (CORRIGIDA PARA FIREFOX)
    // =========================================================================
    if (window.location.hostname === 'web.whatsapp.com') {
        const abrirChatSemReload = (fone) => {
            const digitos = String(fone || '').replace(/\D/g, '');
            if (!digitos) return;

            // Força o Firefox a pular para esta aba/janela via permissão do Tampermonkey!
            try { window.focus(); } catch (e) {}

            const tentarDisparo = () => {
                const container = document.getElementById('app') || document.body;
                if (!container) {
                    setTimeout(tentarDisparo, 300);
                    return;
                }

                try { window.focus(); } catch (e) {}

                const a = document.createElement('a');
                a.href = `https://api.whatsapp.com/send?phone=${digitos}`;
                a.style.cssText = 'position:fixed; top:0; left:0; width:1px; height:1px; opacity:0.01; z-index:999999;';
                container.appendChild(a);
                a.click();

                setTimeout(() => a.remove(), 400);
            };

            tentarDisparo();
        };

        const enviarPing = () => {
            try {
                if (typeof GM_setValue === 'function') {
                    GM_setValue('gsus_whats_aba_ativa_ts', Date.now());
                }
            } catch (e) {}
        };
        enviarPing();
        setInterval(enviarPing, 3000);

        window.addEventListener('beforeunload', () => {
            try {
                if (typeof GM_setValue === 'function') GM_setValue('gsus_whats_aba_ativa_ts', 0);
            } catch (e) {}
        });

        if (typeof GM_addValueChangeListener === 'function') {
            GM_addValueChangeListener('gsus_whats_comando', (key, oldVal, newVal) => {
                if (!newVal) return;
                try {
                    const cmd = typeof newVal === 'string' ? JSON.parse(newVal) : newVal;
                    if (cmd && cmd.phone && (Date.now() - cmd.ts < 12000)) {
                        abrirChatSemReload(cmd.phone);
                    }
                } catch (err) {}
            });
        }

        return; // Encerra aqui para não executar código do GSUS no WhatsApp
    }

    const acionarWhatsAppGSUS = function(digitos) {
        const num = String(digitos || '').replace(/\D/g, '');
        if (!num) return;

        let enviouPelaPonte = false;
        try {
            if (typeof GM_setValue === 'function' && typeof GM_getValue === 'function' && typeof GM_addValueChangeListener === 'function') {
                const ultimoPing = Number(GM_getValue('gsus_whats_aba_ativa_ts', 0));
                if (ultimoPing > 0 && (Date.now() - ultimoPing) < 8000) {
                    GM_setValue('gsus_whats_comando', JSON.stringify({ phone: num, ts: Date.now() }));
                    enviouPelaPonte = true;
                }
            }
        } catch (e) {}

        if (enviouPelaPonte) {
            const toast = document.createElement('div');
            toast.textContent = `📲 Conversa aberta no seu separador do WhatsApp Web! (+${num})`;
            toast.style.cssText = `
                position: fixed; bottom: 20px; right: 20px; z-index: 2147483647;
                background: #128C7E; color: #fff; padding: 11px 16px; border-radius: 8px;
                font-family: 'Segoe UI', Arial, sans-serif; font-size: 13px; font-weight: bold;
                box-shadow: 0 6px 20px rgba(0,0,0,0.35); pointer-events: none;
            `;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 3000);

            try {
                if (window._gsusJanelaWhatsRef && !window._gsusJanelaWhatsRef.closed) {
                    window._gsusJanelaWhatsRef.focus();
                }
            } catch (e) {}
        } else {
            // Se o separador do WhatsApp não estiver aberto ou a ponte não respondeu, abre direto
            const w = window.open(`https://web.whatsapp.com/send?phone=${num}`, 'gsus_whatsapp_web');
            window._gsusJanelaWhatsRef = w;
            if (w) {
                try { w.focus(); } catch (e) {}
            } else {
                alert('O Firefox bloqueou a abertura da janela do WhatsApp. Permita pop-ups para gsus.pr.gov.br na barra de endereço!');
            }
        }
    };
    globalThis.gsusAbrirWhatsInstantaneo = acionarWhatsAppGSUS;
    try { unsafeWindow.gsusAbrirWhatsInstantaneo = acionarWhatsAppGSUS; } catch (e) {}

    globalThis.gsusAbrirWhatsInstantaneo = function(digitos) {
        const num = String(digitos || '').replace(/\D/g, '');
        if (!num) return;

        let enviouPelaPonte = false;
        try {
            if (typeof GM_setValue === 'function' && typeof GM_getValue === 'function') {
                const ultimoPing = Number(GM_getValue('gsus_whats_aba_ativa_ts', 0));
                if ((Date.now() - ultimoPing) < 8000) {
                    GM_setValue('gsus_whats_comando', JSON.stringify({ phone: num, ts: Date.now() }));
                    enviouPelaPonte = true;
                }
            }
        } catch (e) {
            console.warn('Falha na ponte GM WhatsApp, abrindo via window.open:', e);
        }

        if (enviouPelaPonte) {
            const toast = document.createElement('div');
            toast.textContent = `📲 Conversa aberta na sua aba do WhatsApp Web! (${num})`;
            toast.style.cssText = `
                position: fixed; bottom: 20px; right: 20px; z-index: 9999999;
                background: #128C7E; color: #fff; padding: 10px 16px; border-radius: 8px;
                font-family: 'Segoe UI', Arial, sans-serif; font-size: 12.5px; font-weight: bold;
                box-shadow: 0 6px 20px rgba(0,0,0,0.3); pointer-events: none;
            `;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 2800);

            try {
                if (globalThis._gsusJanelaWhatsRef && !globalThis._gsusJanelaWhatsRef.closed) {
                    globalThis._gsusJanelaWhatsRef.focus();
                }
            } catch (e) {}
        } else {
            // Fallback garantido: abre ou reutiliza a aba nomeada do WhatsApp Web
            const w = window.open(`https://web.whatsapp.com/send?phone=${num}`, 'gsus_whatsapp_web');
            globalThis._gsusJanelaWhatsRef = w;
            if (w) {
                try { w.focus(); } catch (e) {}
            }
        }
    };

    function gsusAbrirWhatsInstantaneo(digitos) {
        const num = String(digitos || '').replace(/\D/g, '');
        if (!num) return;

        const temPonteGM = (typeof GM_setValue === 'function' && typeof GM_getValue === 'function');
        const ultimoPing = temPonteGM ? Number(GM_getValue('gsus_whats_aba_ativa_ts', 0)) : 0;
        const abaWhatsJaAberta = (Date.now() - ultimoPing) < 9000;

        if (temPonteGM && abaWhatsJaAberta) {
            // Manda o número para a aba aberta do WhatsApp Web
            GM_setValue('gsus_whats_comando', JSON.stringify({ phone: num, ts: Date.now() }));

            // Aviso discreto na tela caso o Firefox bloqueie a troca automática de aba
            const toast = document.createElement('div');
            toast.textContent = `📲 Conversa aberta na sua aba do WhatsApp Web!`;
            toast.style.cssText = `
                position: fixed; bottom: 20px; right: 20px; z-index: 999999;
                background: #128C7E; color: #fff; padding: 10px 16px; border-radius: 8px;
                font-family: 'Segoe UI', Arial, sans-serif; font-size: 12.5px; font-weight: bold;
                box-shadow: 0 6px 20px rgba(0,0,0,0.25); pointer-events: none;
            `;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 2600);

            try {
                if (window._gsusJanelaWhatsRef && !window._gsusJanelaWhatsRef.closed) {
                    window._gsusJanelaWhatsRef.focus();
                }
            } catch (e) {}
        } else {
            // Se não houver aba do WhatsApp aberta (ou faltou F5 nela), abre/reutiliza a aba nomeada direto
            window._gsusJanelaWhatsRef = window.open(`https://web.whatsapp.com/send?phone=${num}`, 'gsus_whatsapp_web');
            if (window._gsusJanelaWhatsRef) window._gsusJanelaWhatsRef.focus();
        }
    }

    // Função global chamada pelo botão verde do WhatsApp nos modais do GSUS
    window.gsusAbrirWhatsInstantaneo = function(digitos) {
        const num = String(digitos || '').replace(/\D/g, '');
        if (!num) return;

        const temPonteGM = (typeof GM_setValue === 'function' && typeof GM_getValue === 'function');
        const ultimoPing = temPonteGM ? Number(GM_getValue('gsus_whats_aba_ativa_ts', 0)) : 0;
        const abaWhatsJaAberta = (Date.now() - ultimoPing) < 10000;

        if (temPonteGM && abaWhatsJaAberta) {
            // Envia comando instantâneo para a aba já aberta (sem recarregar!)
            GM_setValue('gsus_whats_comando', JSON.stringify({ phone: num, ts: Date.now() }));
            // Tenta puxar o foco para a aba caso ela tenha sido aberta pelo GSUS antes
            try {
                if (window._gsusJanelaWhatsRef && !window._gsusJanelaWhatsRef.closed) {
                    window._gsusJanelaWhatsRef.focus();
                }
            } catch (e) {}
        } else {
            // Se não houver nenhuma aba do WhatsApp aberta ainda, abre uma nova direto no número
            window._gsusJanelaWhatsRef = window.open(`https://web.whatsapp.com/send?phone=${num}`, 'gsus_whatsapp_web');
            if (window._gsusJanelaWhatsRef) window._gsusJanelaWhatsRef.focus();
        }
    };

    if (window._gsusPainelCentralIniciado) return;
    window._gsusPainelCentralIniciado = true;

    const win = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;

    if (!document.getElementById('conteudo') && !document.getElementById('queixa')) return;

    window.addEventListener('load', () => {
        document.oncontextmenu = null;
        win.oncontextmenu = null;
    });

    // =========================================================================
    // CHAVE GERAL: MODO GSUS ORIGINAL PURO (DESATIVA TODO O SCRIPT ATÉ REATIVAR)
    // =========================================================================
    if (localStorage.getItem('gsus_modo_original_puro') === '1') {
        const inserirBotaoReativarPainel = () => {
            const cab = document.getElementById('cabecalho');
            if (!cab || document.getElementById('gsus-btn-reativar-painel')) return;
            if (getComputedStyle(cab).position === 'static') cab.style.position = 'relative';

            const btnPainel = document.createElement('button');
            btnPainel.id = 'gsus-btn-reativar-painel';
            btnPainel.type = 'button';
            btnPainel.innerText = '📅 Painel';
            btnPainel.title = 'Reativar Painel Central e abrir a tela inicial';
            btnPainel.style.cssText = `
                position: absolute; top: 10px; left: 50%; transform: translateX(-50%);
                z-index: 9000; padding: 4px 11px; background: #165C9F; color: #fff;
                border: 1px solid rgba(0,0,0,0.18); border-radius: 5px;
                font-family: 'Segoe UI', Arial, sans-serif; font-size: 11.5px; font-weight: bold;
                cursor: pointer; box-shadow: 0 1px 4px rgba(0,0,0,0.18); white-space: nowrap;
            `;
            btnPainel.onclick = () => {
                localStorage.removeItem('gsus_modo_original_puro');
                window.location.href = '/gsus-integrado/inicial.do?action=carregarEASPadrao';
            };
            cab.appendChild(btnPainel);
        };

        inserirBotaoReativarPainel();
        window.addEventListener('DOMContentLoaded', inserirBotaoReativarPainel);
        return;
    }

    if (localStorage.getItem('gsus_modo_original_puro') === '1') {
        const inserirBotaoReativarPainel = () => {
            const cab = document.getElementById('cabecalho');
            if (!cab || document.getElementById('gsus-btn-reativar-painel')) return;
            if (getComputedStyle(cab).position === 'static') cab.style.position = 'relative';

            const btnPainel = document.createElement('button');
            btnPainel.id = 'gsus-btn-reativar-painel';
            btnPainel.type = 'button';
            btnPainel.innerText = '📅 Painel';
            btnPainel.title = 'Reativar Painel Central e abrir a tela inicial';
            btnPainel.style.cssText = `
                position: absolute; top: 10px; left: 50%; transform: translateX(-50%);
                z-index: 9000; padding: 4px 11px; background: #165C9F; color: #fff;
                border: 1px solid rgba(0,0,0,0.18); border-radius: 5px;
                font-family: 'Segoe UI', Arial, sans-serif; font-size: 11.5px; font-weight: bold;
                cursor: pointer; box-shadow: 0 1px 4px rgba(0,0,0,0.18); white-space: nowrap;
            `;
            btnPainel.onclick = () => {
                localStorage.removeItem('gsus_modo_original_puro');
                window.location.href = '/gsus-integrado/inicial.do?action=carregarEASPadrao';
            };
            cab.appendChild(btnPainel);
        };

        inserirBotaoReativarPainel();
        window.addEventListener('DOMContentLoaded', inserirBotaoReativarPainel);
        return;
    }

    // Esconde a barra azul (#barra_acao_top), os Avisos (#conteudo_painel), o menu (#gsus-barra-menu-flex) e resíduos do coolmenus4
    if (!document.getElementById('gsus-ocultar-conteudo-painel')) {
        const stOcultarAvisos = document.createElement('style');
        stOcultarAvisos.id = 'gsus-ocultar-conteudo-painel';
        stOcultarAvisos.textContent = `
            html body #conteudo_painel,
            html body #barra_acao_top,
            html body #gsus-barra-menu-flex,
            html body .clBar,
            html body #divBg,
            html body div[id^="oCMenu"][id$="bar"],
            html body div[id^="cmBG"] {
                display: none !important;
            }
            html body #menu {
                height: 0px !important;
                overflow: hidden !important;
                border: none !important;
            }
        `;
        (document.head || document.documentElement).appendChild(stOcultarAvisos);
    }


    // =========================================================================
    // CONFIGURAÇÕES PESSOAIS
    // =========================================================================
    const CONFIG = {
        idProfissional: "",
        nomeProfissionalPadrao: "",
        nomeLocalTodos: "CAP JARDIM SOCIAL (Todos)",
        codEasRegional: "3960",
        codEasSMS: "3334",
        codEasUsuario: "38810",
        codUnidadeOrg: "5797", // AMBULATÓRIO
        maxSessoesIA: 5,
        semanasFuturasRecorrencia: 8,
        urlAiStudioKeys: "https://aistudio.google.com/apikey",
        modelosGemini: [
            "models/gemini-2.5-flash-lite",
            "models/gemini-2.5-flash",
            "models/gemma-3-27b-it",
            "models/gemini-3-flash-preview"
        ]
    };

    const MOTIVOS_BLOQUEIO = [
        { value: "403", text: "Atividade Administrativa" },
        { value: "35",  text: "Curso/Treinamento/Capacitação" },
        { value: "100", text: "Outro Motivo" },
        { value: "40",  text: "Atestado Médico" },
        { value: "20",  text: "Ausência Particular" },
        { value: "30",  text: "Congresso/Evento" },
        { value: "75",  text: "Erro na Geração da Oferta" },
        { value: "5",   text: "Férias" },
        { value: "15",  text: "Greve Geral" },
        { value: "65",  text: "Licença Legal Não Especificada" },
        { value: "45",  text: "Licença Maternidade" },
        { value: "50",  text: "Licença Paternidade" },
        { value: "60",  text: "Licença Prêmio" },
        { value: "55",  text: "Licença Tratamento de Saúde" },
        { value: "400", text: "Operação Re-Conhecer Aplicação" },
        { value: "401", text: "Operação Re-Conhecer Correção" },
        { value: "402", text: "Operação Re-Conhecer Devolutiva" },
        { value: "10",  text: "Ponto Facultativo" },
        { value: "25",  text: "Viagem a Serviço" }
    ];

    const MOTIVOS_CANCELAMENTO_ADMISSAO = [
        { value: "200", text: "Admissão para o profissional de saúde incorreto." },
        { value: "210", text: "Admissão para o procedimento incorreto." },
        { value: "220", text: "Admissão do paciente incorreto." },
        { value: "230", text: "O Profissional de Saúde não está presente." }
    ];

    const MOTIVOS_NAO_REALIZADO = [
        { value: "10", text: "Paciente Faltou" },
        { value: "40", text: "Mudança na Data do Procedimento" },
        { value: "80", text: "Doença do Paciente" },
        { value: "20", text: "Médico Faltou" },
        { value: "90", text: "Problemas com Transporte do Paciente" },
        { value: "95", text: "Internação do Paciente" },
        { value: "15", text: "Atendido na Rede Particular" },
        { value: "30", text: "Equipamento em Manutenção" },
        { value: "85", text: "Óbito do Paciente" }
    ];

    const CAMPOS_MEMORIA = [
        'queixa', 'exameFisico', 'conduta',
        'examesAnteriores', 'justificativa', 'grupoAtendimento'
    ];

    // =========================================================================
    // BOTÃO FIXO NO CABEÇALHO SUPERIOR (#cabecalho) PARA VOLTAR / ALTERNAR TELA
    // =========================================================================
    function instalarBotaoCabecalhoCentral(aoClicar, rotuloInicial = '📅 Agenda Central', corFundo = '#165C9F') {
        const cab = document.getElementById('cabecalho');
        if (!cab) return null;

        const existente = document.getElementById('gsus-btn-cabecalho-central');
        if (existente) existente.remove();

        if (getComputedStyle(cab).position === 'static') {
            cab.style.position = 'relative';
        }

        const btn = document.createElement('button');
        btn.id = 'gsus-btn-cabecalho-central';
        btn.type = 'button';
        btn.innerText = rotuloInicial;
        btn.style.cssText = `
            position: absolute;
            top: 50%;
            left: 345px;
            transform: translateY(-50%);
            z-index: 9000;
            padding: 5px 13px;
            background: ${corFundo};
            color: #fff;
            border: 1px solid rgba(0,0,0,0.15);
            border-radius: 6px;
            font-family: 'Segoe UI', Arial, sans-serif;
            font-size: 12px;
            font-weight: bold;
            cursor: pointer;
            box-shadow: 0 2px 6px rgba(0,0,0,0.16);
            transition: opacity 0.15s;
        `;
        btn.onmouseover = () => { btn.style.opacity = '0.9'; };
        btn.onmouseout = () => { btn.style.opacity = '1'; };
        btn.onclick = aoClicar;

        cab.appendChild(btn);
        return btn;
    }

    // =========================================================================
    // MODO PRIVACIDADE / GRAVAÇÃO (OLHO ABERTO / FECHADO PARA CENSURAR DADOS)
    // =========================================================================
    function isModoPrivacidadeAtivo() {
        return localStorage.getItem('gsus_modo_privacidade') === '1';
    }

    function censurarElementosNativosGSUS() {
        if (!isModoPrivacidadeAtivo()) return;

        const termosSensiveis = [
            'nº cns', 'no cns', 'cns:', 'mae:', 'mãe:', 'nome da mae', 'nome da mãe',
            'nome do paciente', 'nº prontuario', 'nº prontuário', 'no prontuario',
            'telefone', 'nascimento:', 'residencia:', 'residência:', 'cpf:', 'rg:'
        ];

        const seletorIgnorar = '#gsus-agenda-central, #gsus-painel-lateral, #gsus-modal-overlay, #menu, #barra_esquerda, #menu_lateral, .menu_atendimento';

        document.querySelectorAll('table').forEach(tbl => {
            if (tbl.closest(seletorIgnorar)) return;
            const txt = (tbl.innerText || '').toLowerCase();
            if (termosSensiveis.some(t => txt.includes(t))) {
                tbl.querySelectorAll('tr').forEach(tr => {
                    if (tr.closest(seletorIgnorar)) return;
                    const trTxt = (tr.innerText || '').toLowerCase();
                    if (
                        termosSensiveis.some(t => trTxt.includes(t)) ||
                        /\(\d{3}\.\d{3}\)|\d{3}\.\d{4}\.\d{4}\.\d{4}|\(\d{2}\)\s*\d{4,5}-\d{4}/.test(trTxt)
                    ) {
                        tr.classList.add('gsus-censurar');
                    }
                });
            }
        });

        document.querySelectorAll('div, td, span').forEach(el => {
            if (el.children.length > 4) return;
            if (el.closest(seletorIgnorar)) return;
            const t = (el.innerText || '').trim();
            if (t.length > 5 && t.length < 220) {
                if (/Prontu[áa]rio\s*:\s*\d+|M[ãa]e\s*:\s*[A-ZÀ-Ú]{3,}|N[º°]\s*CNS\s*:/i.test(t)) {
                    el.classList.add('gsus-censurar');
                }
            }
        });
    }

    function aplicarCssModoPrivacidade() {
        let styleEl = document.getElementById('gsus-style-privacidade');
        if (!isModoPrivacidadeAtivo()) {
            if (styleEl) styleEl.remove();
            document.documentElement.classList.remove('gsus-privacidade-ativa');
            document.querySelectorAll('.gsus-censurar').forEach(el => el.classList.remove('gsus-censurar'));
            if (window._gsusObsPrivacidade) {
                window._gsusObsPrivacidade.disconnect();
                window._gsusObsPrivacidade = null;
            }
            return;
        }

        document.documentElement.classList.add('gsus-privacidade-ativa');
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'gsus-style-privacidade';
            styleEl.textContent = `
                .gsus-privacidade-ativa .gsus-censurar,
                .gsus-privacidade-ativa #nomePaciente,
                .gsus-privacidade-ativa #codPaciente,
                .gsus-privacidade-ativa #nomeMae,
                .gsus-privacidade-ativa #cpf,
                .gsus-privacidade-ativa #cns,
                .gsus-privacidade-ativa #rg,
                .gsus-privacidade-ativa input[name*="nomePaciente" i],
                .gsus-privacidade-ativa input[name*="codPaciente" i],
                .gsus-privacidade-ativa input[name*="nomeMae" i],
                .gsus-privacidade-ativa input[name*="cpf" i],
                .gsus-privacidade-ativa input[name*="cns" i],
                .gsus-privacidade-ativa input[name*="rg" i],
                .gsus-privacidade-ativa #inp-pront-agendar,
                .gsus-privacidade-ativa #inp-nome-agendar,
                .gsus-privacidade-ativa #esp-prontuario,
                .gsus-privacidade-ativa #esp-nome,
                .gsus-privacidade-ativa #sel-paciente-agenda,
                .gsus-privacidade-ativa #lista-base-ag-lote,
                .gsus-privacidade-ativa #tbody-matriz-lote td:first-child,
                .gsus-privacidade-ativa .item-pac-sist,
                .gsus-privacidade-ativa #list_tabela td:nth-child(2),
                .gsus-privacidade-ativa #list_tabela td:nth-child(3),
                .gsus-privacidade-ativa #list_tabela td:nth-child(4),
                .gsus-privacidade-ativa .dados_paciente,
                .gsus-privacidade-ativa .cabecalho_paciente,
                .gsus-privacidade-ativa #ce-queixa,
                .gsus-privacidade-ativa #ce-hma,
                .gsus-privacidade-ativa #ce-exame,
                .gsus-privacidade-ativa #ce-conduta,
                .gsus-privacidade-ativa #queixa,
                .gsus-privacidade-ativa #historiaMorbidaAtual,
                .gsus-privacidade-ativa #exameFisico,
                .gsus-privacidade-ativa #conduta {
                    filter: blur(6px) !important;
                    user-select: none !important;
                }
            `;
            document.head.appendChild(styleEl);
        }

        censurarElementosNativosGSUS();

        if (!window._gsusObsPrivacidade && document.body) {
            window._gsusObsPrivacidade = new MutationObserver(() => {
                if (isModoPrivacidadeAtivo()) censurarElementosNativosGSUS();
            });
            window._gsusObsPrivacidade.observe(document.body, { childList: true, subtree: true });
        }
    }

    function alternarModoPrivacidade() {
        const novoEstado = !isModoPrivacidadeAtivo();
        localStorage.setItem('gsus_modo_privacidade', novoEstado ? '1' : '0');
        aplicarCssModoPrivacidade();
        atualizarBotoesPrivacidade();
        if (typeof window._gsusRedesenharAgendaPrivacidade === 'function') {
            window._gsusRedesenharAgendaPrivacidade();
        }
    }

    function atualizarBotoesPrivacidade() {
        const ativo = isModoPrivacidadeAtivo();
        document.querySelectorAll('.gsus-btn-toggle-privacidade').forEach(btn => {
            const isLateral = btn.closest('#gsus-painel-lateral');
            btn.innerHTML = isLateral
                ? (ativo ? '🙈 Censura: ATIVA' : '👁️ Censurar Dados')
            : (ativo ? '🙈' : '👁️');
            btn.title = ativo
                ? 'Modo Gravação ATIVO (dados censurados) — Clique para revelar'
            : 'Ocultar nomes, CPF, RG e prontuários para gravação';
            btn.style.background = ativo ? '#c0392b' : '#34495e';
        });
    }

    aplicarCssModoPrivacidade();
    window.addEventListener('DOMContentLoaded', () => {
        aplicarCssModoPrivacidade();
        atualizarBotoesPrivacidade();
    });

    // =========================================================================
    // MENU NATIVO DO GSUS RECONSTRUÍDO VIA PARSE DO .makeMenu() + ABERTURA POR CLIQUE
    // =========================================================================
    function tornarMenuNativoGSUSResponsivo() {
        const itensOcultar = new Set([
            'internacao',
            'farmacia',
            'laboratorio',
            'enfermagem',
            'scih',
            'contato dra',
            'desconectar'
        ]);

        const estiloId = 'gsus-style-menu-moderno';
        if (!document.getElementById(estiloId)) {
            const st = document.createElement('style');
            st.id = estiloId;
            st.textContent = `
                html, body {
                    max-width: 100% !important;
                    overflow-x: hidden !important;
                }
                #cabecalho, #topo, #conteudo, #rodape {
                    max-width: 100% !important;
                    box-sizing: border-box !important;
                }
                body.gsus-menu-moderno-ativo .clLevel0border,
                body.gsus-menu-moderno-ativo .clLevel1border,
                body.gsus-menu-moderno-ativo .clLevel2border {
                    visibility: hidden !important;
                    pointer-events: none !important;
                    left: -9999px !important;
                }
                #gsus-barra-menu-flex {
                    display: flex !important;
                    flex-wrap: nowrap !important;
                    align-items: stretch !important;
                    justify-content: center !important;
                    width: 100% !important;
                    height: 26px !important;
                    background: #e6e6e6 !important;
                    border-top: 1px solid #b8b8b8 !important;
                    border-bottom: 1px solid #9e9e9e !important;
                    box-sizing: border-box !important;
                    position: relative !important;
                    z-index: 9500 !important;
                    font-family: 'Segoe UI', Arial, sans-serif !important;
                }
                .gsus-m0-item {
                    position: relative;
                    flex: 0 0 auto;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-right: 1px solid #c2c2c2;
                    cursor: pointer;
                    user-select: none;
                }
                .gsus-m0-item:first-child {
                    border-left: 1px solid #c2c2c2;
                }
                .gsus-m0-titulo {
                    padding: 0 12px;
                    text-align: center;
                    white-space: nowrap;
                    font-size: 11px;
                    font-weight: bold;
                    color: #0b4f8a;
                    line-height: 24px;
                }
                .gsus-m0-item:hover > .gsus-m0-titulo,
                .gsus-m0-item.aberto > .gsus-m0-titulo {
                    background: #165C9F;
                    color: #fff;
                }
                .gsus-m1-drop {
                    display: none;
                    position: absolute;
                    top: 100%;
                    left: 0;
                    min-width: 240px;
                    max-width: 320px;
                    background: #fff;
                    border: 1px solid #94a3b8;
                    border-top: 2px solid #165C9F;
                    box-shadow: 0 8px 20px rgba(0,0,0,0.22);
                    z-index: 9800;
                    flex-direction: column;
                }
                .gsus-m0-item.aberto > .gsus-m1-drop {
                    display: flex;
                }
                .gsus-m1-row {
                    display: flex;
                    flex-direction: column;
                    border-bottom: 1px solid #e2e8f0;
                }
                .gsus-m1-row:last-child {
                    border-bottom: none;
                }
                .gsus-m1-btn {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    padding: 6px 10px;
                    font-size: 11.5px;
                    color: #1e293b;
                    background: #fff;
                    cursor: pointer;
                    line-height: 1.3;
                }
                .gsus-m1-btn:hover,
                .gsus-m1-row.aberto > .gsus-m1-btn {
                    background: #dbeafe;
                    color: #0f3d6e;
                    font-weight: 600;
                }
                .gsus-m2-box {
                    display: none;
                    flex-direction: column;
                    background: #f8fafc;
                    border-top: 1px solid #cbd5e1;
                    border-left: 3px solid #165C9F;
                }
                .gsus-m1-row.aberto > .gsus-m2-box {
                    display: flex;
                }
                .gsus-m2-btn {
                    padding: 5px 10px 5px 14px;
                    font-size: 11px;
                    color: #334155;
                    border-bottom: 1px solid #e2e8f0;
                    cursor: pointer;
                    line-height: 1.3;
                }
                .gsus-m2-btn:last-child {
                    border-bottom: none;
                }
                .gsus-m2-btn:hover {
                    background: #165C9F;
                    color: #fff;
                }
                /* Compacta o espaço entre o menu, a barra de Avisos e a Agenda */
                #conteudo {
                    padding-top: 2px !important;
                    margin-top: 0 !important;
                }
                #conteudo > br,
                #topo > br,
                #cabecalho + br {
                    display: none !important;
                }
                #conteudo > table,
                #conteudo > div {
                    margin-top: 4px !important;
                    margin-bottom: 4px !important;
                }
                #gsus-agenda-custom,
                [id*="gsus-agenda"] {
                    margin-top: 4px !important;
                    padding-top: 8px !important;
                }
            `;
            document.head.appendChild(st);
        }

        const winGlobal = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;

        const fecharTodosMenus = () => {
            document.querySelectorAll('#gsus-barra-menu-flex .gsus-m0-item.aberto, #gsus-barra-menu-flex .gsus-m1-row.aberto')
                .forEach(el => el.classList.remove('aberto'));
        };

        if (!window._gsusListenersFecharMenu) {
            window._gsusListenersFecharMenu = true;
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#gsus-barra-menu-flex')) {
                    fecharTodosMenus();
                }
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') fecharTodosMenus();
            });
        }

        const extrairArvoreDosScripts = () => {
            const mapaItens = new Map();
            const scripts = Array.from(document.querySelectorAll('script'));
            const regexMakeMenu = /\.makeMenu\s*\(\s*(['"])(.*?)\1\s*,\s*(['"])(.*?)\3\s*,\s*(['"])(.*?)\5(?:\s*,\s*(['"])(.*?)\7)?(?:\s*,\s*(['"])(.*?)\9)?/g;

            for (const sc of scripts) {
                const codigo = sc.textContent || '';
                if (!codigo.includes('makeMenu')) continue;

                let match;
                regexMakeMenu.lastIndex = 0;
                while ((match = regexMakeMenu.exec(codigo)) !== null) {
                    const id = (match[2] || '').trim();
                    const pai = (match[4] || '').trim();
                    const textoBruto = match[6] || '';
                    const link = (match[8] || '').trim();
                    const target = (match[10] || '').trim();

                    const textoLimpo = textoBruto
                    .replace(/<[^>]+>/g, '')
                    .replace(/&nbsp;/gi, ' ')
                    .replace(/&amp;/gi, '&')
                    .trim();

                    if (id && textoLimpo && !mapaItens.has(id)) {
                        mapaItens.set(id, {
                            id,
                            pai,
                            texto: textoLimpo,
                            link,
                            target,
                            filhos: []
                        });
                    }
                }
            }

            const raizes = [];
            mapaItens.forEach(item => {
                if (!item.pai || !mapaItens.has(item.pai)) {
                    raizes.push(item);
                } else {
                    mapaItens.get(item.pai).filhos.push(item);
                }
            });

            return raizes;
        };

        const encontrarAlvoInsercaoAbaixoLinhaAzul = () => {
            const cab = document.getElementById('cabecalho');
            const topo = document.getElementById('topo');
            const raizBusca = topo || document.body;

            const todos = Array.from(raizBusca.querySelectorAll('div, table, tr, p, span'));
            const matchTexto = todos.find(el => {
                const txt = el.textContent || '';
                return (txt.includes('EAS:') || txt.includes('Unidade:')) && el.offsetHeight > 0 && el.offsetHeight < 70;
            });

            if (matchTexto) {
                let blocoAzul = matchTexto;
                while (
                    blocoAzul.parentElement &&
                    blocoAzul.parentElement !== topo &&
                    blocoAzul.parentElement !== document.body &&
                    blocoAzul.parentElement.offsetHeight < 70
                ) {
                    blocoAzul = blocoAzul.parentElement;
                }
                return blocoAzul;
            }

            return topo || cab;
        };

        const construirMenuModerno = () => {
            if (document.getElementById('gsus-barra-menu-flex')) return true;

            const alvoInsercao = encontrarAlvoInsercaoAbaixoLinhaAzul();
            if (!alvoInsercao) return false;

            const raizes = extrairArvoreDosScripts();
            if (raizes.length === 0) return false;

            const executarItem = (item) => {
                if (!item.link) return;
                fecharTodosMenus();
                if (item.link.toLowerCase().startsWith('javascript:')) {
                    try {
                        winGlobal.eval(item.link.slice(11));
                    } catch (_) {}
                } else if (item.target === '_blank') {
                    window.open(item.link, '_blank');
                } else {
                    window.location.href = item.link;
                }
            };

            const barra = document.createElement('div');
            barra.id = 'gsus-barra-menu-flex';

            raizes.forEach(r => {
                if (itensOcultar.has(normalizarTexto(r.texto))) return;

                const el0 = document.createElement('div');
                el0.className = 'gsus-m0-item';

                const tit0 = document.createElement('div');
                tit0.className = 'gsus-m0-titulo';
                tit0.textContent = r.texto;
                el0.appendChild(tit0);

                if (r.filhos.length > 0) {
                    const drop1 = document.createElement('div');
                    drop1.className = 'gsus-m1-drop';

                    r.filhos.forEach(f1 => {
                        const row1 = document.createElement('div');
                        row1.className = 'gsus-m1-row';

                        const btn1 = document.createElement('div');
                        btn1.className = 'gsus-m1-btn';
                        btn1.innerHTML = `<span>${f1.texto}</span>${f1.filhos.length > 0 ? '<span class="gsus-seta-sub" style="font-size:9px; color:#64748b;">▼</span>' : ''}`;

                        btn1.onclick = (e) => {
                            e.stopPropagation();
                            if (f1.filhos.length > 0) {
                                const estavaAberto = row1.classList.contains('aberto');
                                drop1.querySelectorAll('.gsus-m1-row.aberto').forEach(otra => {
                                    otra.classList.remove('aberto');
                                    const s = otra.querySelector('.gsus-seta-sub');
                                    if (s) s.textContent = '▼';
                                });
                                if (!estavaAberto) {
                                    row1.classList.add('aberto');
                                    const s = btn1.querySelector('.gsus-seta-sub');
                                    if (s) s.textContent = '▲';
                                }
                            } else if (f1.link) {
                                executarItem(f1);
                            }
                        };
                        row1.appendChild(btn1);

                        if (f1.filhos.length > 0) {
                            const box2 = document.createElement('div');
                            box2.className = 'gsus-m2-box';

                            f1.filhos.forEach(f2 => {
                                const btn2 = document.createElement('div');
                                btn2.className = 'gsus-m2-btn';
                                btn2.textContent = f2.texto;
                                btn2.onclick = (e) => {
                                    e.stopPropagation();
                                    executarItem(f2);
                                };
                                box2.appendChild(btn2);
                            });

                            row1.appendChild(box2);
                        }

                        drop1.appendChild(row1);
                    });

                    tit0.onclick = (e) => {
                        e.stopPropagation();
                        const estavaAberto = el0.classList.contains('aberto');
                        fecharTodosMenus();
                        if (!estavaAberto) {
                            el0.classList.add('aberto');
                            drop1.style.left = '0';
                            drop1.style.right = 'auto';
                            const rect = drop1.getBoundingClientRect();
                            if (rect.right > window.innerWidth - 8) {
                                drop1.style.left = 'auto';
                                drop1.style.right = '0';
                            }
                        }
                    };

                    el0.appendChild(drop1);
                } else if (r.link) {
                    tit0.onclick = (e) => {
                        e.stopPropagation();
                        executarItem(r);
                    };
                }

                barra.appendChild(el0);
            });

            alvoInsercao.insertAdjacentElement('afterend', barra);
            document.body.classList.add('gsus-menu-moderno-ativo');

            const menuAntigo = document.getElementById('menu');
            if (menuAntigo) {
                menuAntigo.style.height = '0px';
                menuAntigo.style.overflow = 'hidden';
            }

            return true;
        };

        if (!construirMenuModerno()) {
            let tent = 0;
            const timerMenu = setInterval(() => {
                tent++;
                if (construirMenuModerno() || tent > 30) {
                    clearInterval(timerMenu);
                }
            }, 200);
        }
    }

    tornarMenuNativoGSUSResponsivo();
    window.addEventListener('DOMContentLoaded', tornarMenuNativoGSUSResponsivo);
    window.addEventListener('load', tornarMenuNativoGSUSResponsivo);

    // =========================================================================
    // UTILITÁRIOS DE DATA, TEXTO, IDADE E TEMPO DE SERVIÇO
    // =========================================================================
    function formatarDataBR(d) {
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    }

    function parseDataBR(dataBR) {
        const [dia, mes, ano] = String(dataBR || '').split('/').map(Number);
        if (!dia || !mes || !ano) return null;
        const dt = new Date(ano, mes - 1, dia);
        dt.setHours(0, 0, 0, 0);
        return dt;
    }

    function getInicioSemana(dataRef) {
        const d = new Date(dataRef);
        const diaSemana = d.getDay();
        const diff = diaSemana === 0 ? -6 : 1 - diaSemana;
        d.setDate(d.getDate() + diff);
        d.setHours(0, 0, 0, 0);
        return d;
    }

    function getIntervaloMes(dataRef) {
        const d = new Date(dataRef);
        const primeiroDia = new Date(d.getFullYear(), d.getMonth(), 1);
        const ultimoDia = new Date(d.getFullYear(), d.getMonth() + 1, 0);
        return {
            chaveMes: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
            inicioBR: formatarDataBR(primeiroDia),
            fimBR: formatarDataBR(ultimoDia)
        };
    }

    function adicionarDias(dataBase, dias) {
        const d = new Date(dataBase);
        d.setDate(d.getDate() + dias);
        d.setHours(0, 0, 0, 0);
        return d;
    }

    function nomeDiaSemanaCurto(dataBR) {
        const dt = parseDataBR(dataBR);
        if (!dt) return '';
        const nomes = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
        return nomes[dt.getDay()];
    }

    function preencherCampo(id, valor) {
        const el = document.getElementById(id);
        if (el && valor !== undefined && valor !== null) {
            el.value = valor;
            el.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    function limparHTML(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.innerHTML = str;
        return div.innerText.trim();
    }

    function normalizarTexto(str) {
        return (str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[*?:]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function formatarCpfMascara(cpfDigitos) {
        const d = String(cpfDigitos || '').replace(/\D/g, '');
        if (d.length !== 11) return d;
        return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
    }

    function formatarCnsMascara(cnsDigitos) {
        const d = String(cnsDigitos || '').replace(/\D/g, '');
        if (d.length !== 15) return d;
        return `${d.slice(0, 3)}.${d.slice(3, 7)}.${d.slice(7, 11)}.${d.slice(11, 15)}`;
    }

    function detectarUsuarioLogadoTopo() {
        try {
            const raiz = document.getElementById('topo') || document.body;
            const candidatos = Array.from(raiz.querySelectorAll('div, span, td, p'));

            // 1. Padrão da faixa azul do GSUS: "NOME COMPLETO :: EAS: ... :: Unidade: ..."
            for (const el of candidatos) {
                const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
                if (txt.includes('::') && (txt.includes('EAS:') || txt.includes('Unidade:')) && txt.length < 250) {
                    const antesSeparador = txt.split('::')[0].trim().toUpperCase();
                    if (
                        antesSeparador.length >= 5 &&
                        antesSeparador.split(/\s+/).length >= 2 &&
                        !/AVISOS|MENU|SISTEMA|GSUS|EAS|UNIDADE/.test(antesSeparador)
                    ) {
                        return antesSeparador;
                    }
                }
            }

            // 2. Fallback caso alguma tela use "Usuário: NOME"
            for (const el of candidatos) {
                const txt = (el.innerText || '').trim();
                const m = txt.match(/Usu[áa]rio\s*:\s*([A-ZÀ-Ú][A-ZÀ-Ú\s]{4,60})/i);
                if (m && m[1]) {
                    const limpo = m[1].split(/\n|\||-|::/)[0].trim().toUpperCase();
                    if (limpo.length >= 5 && limpo.split(/\s+/).length >= 2 && !/AVISOS|MENU|SISTEMA|GSUS/.test(limpo)) {
                        return limpo;
                    }
                }
            }
        } catch (e) {}
        return CONFIG.nomeProfissionalPadrao;
    }

    function capitalizarPrimeiroNome(nomeCompleto) {
        const primeiro = String(nomeCompleto || '').trim().split(/\s+/)[0] || '';
        if (!primeiro) return '';
        return primeiro.charAt(0).toUpperCase() + primeiro.slice(1).toLowerCase();
    }

    function serializarJsonImune(val) {
        if (val === null || val === undefined) return 'null';
        const tipo = typeof val;
        if (tipo === 'boolean' || tipo === 'number') return Number.isFinite(val) ? String(val) : 'null';
        if (tipo === 'string') return JSON.stringify(val);
        if (Array.isArray(val)) {
            return '[' + val.map(item => serializarJsonImune(item)).join(',') + ']';
        }
        if (tipo === 'object') {
            const chaves = Object.keys(val);
            const pares = [];
            for (const k of chaves) {
                if (val[k] !== undefined && typeof val[k] !== 'function') {
                    pares.push(JSON.stringify(k) + ':' + serializarJsonImune(val[k]));
                }
            }
            return '{' + pares.join(',') + '}';
        }
        return 'null';
    }

    function calcularAnosCompletosDesde(dataInicioBR, dataFimBR = null) {
        const mIni = String(dataInicioBR || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
        if (!mIni) return null;
        const diaIni = parseInt(mIni[1], 10);
        const mesIni = parseInt(mIni[2], 10) - 1;
        const anoIni = parseInt(mIni[3], 10);

        let ref = new Date();
        if (dataFimBR) {
            const mFim = String(dataFimBR).match(/(\d{2})\/(\d{2})\/(\d{4})/);
            if (mFim) {
                ref = new Date(parseInt(mFim[3], 10), parseInt(mFim[2], 10) - 1, parseInt(mFim[1], 10));
            }
        }

        let anos = ref.getFullYear() - anoIni;
        const mesRef = ref.getMonth();
        if (mesRef < mesIni || (mesRef === mesIni && ref.getDate() < diaIni)) {
            anos--;
        }
        return Math.max(0, anos);
    }

    function obterIdadeRealPaciente(dataNascFallback) {
        const idadeDto = String(win.idadePacienteDTO || '');
        const matchDto = idadeDto.match(/^(\d+)\s*a/i);
        if (matchDto) {
            return parseInt(matchDto[1], 10);
        }
        if (dataNascFallback) {
            return calcularAnosCompletosDesde(dataNascFallback);
        }
        return null;
    }

    function inferirFasePorIdade(idadeNum) {
        if (idadeNum === null || idadeNum === undefined || isNaN(idadeNum)) return 'Adulto';
        if (idadeNum < 12) return 'Criança';
        if (idadeNum < 18) return 'Adolescente';
        if (idadeNum >= 60) return 'Idoso';
        return 'Adulto';
    }

    function abreviarNome(nomeCompleto) {
        if (!nomeCompleto) return '';
        const partes = nomeCompleto.trim().split(/\s+/);
        if (partes.length <= 2) return nomeCompleto.trim();

        const preposicoes = new Set(['DE', 'DA', 'DO', 'DOS', 'DAS', 'E']);
        const primeiro = partes[0];
        const ultimo = partes[partes.length - 1];
        const meio = partes.slice(1, -1)
        .filter(p => !preposicoes.has(p.toUpperCase()))
        .map(p => p[0].toUpperCase() + '.');

        return [primeiro, ...meio, ultimo].join(' ');
    }

    function abreviarMotivo(motivo) {
        if (!motivo) return '';
        const m = motivo.trim();
        if (/mudan[çc]a na data do procedimento/i.test(m)) return 'Mudança na Data';
        if (/curso\/treinamento\/capacita[çc][ãa]o/i.test(m)) return 'Curso';
        return m;
    }

    function isFaltaPaciente(ag) {
        const sit = (ag.situacao || '').toLowerCase();
        const mot = (ag.motivo || '').toLowerCase();
        if (!sit.includes('não atendido')) return false;
        return /falta|faltou|aus[êe]n|n[ãa]o compareceu|abandono/i.test(mot);
    }

    function isMudancaData(ag) {
        const sit = (ag.situacao || '').toLowerCase();
        const mot = (ag.motivo || '').toLowerCase();
        if (!sit.includes('não atendido')) return false;
        return /mudan[çc]a na data/i.test(mot);
    }

    function isPresencaConfirmada(ag) {
        return (ag?.situacao || '').toLowerCase().includes('presença');
    }

    // =========================================================================
    // DETECÇÃO PRECISA DE PERMISSÃO DE ACESSO AO PRONTUÁRIO
    // =========================================================================
    function criarErroPermissaoAcesso(prontuario) {
        const errPerm = new Error('O GSUS exige justificativa para liberar o acesso ao prontuário deste paciente.');
        errPerm.codigo = 'PERMISSAO_ACESSO_NECESSARIA';
        errPerm.prontuario = String(prontuario || '').replace(/\D/g, '');
        return errPerm;
    }

    function htmlExigePermissaoAcessoProntuario(htmlBruto) {
        if (!htmlBruto) return false;
        const doc = new DOMParser().parseFromString(String(htmlBruto), 'text/html');
        doc.querySelectorAll('script, style, #menu, .clLevel0border, .clLevel1border').forEach(el => el.remove());

        const temFormJustificativaAcesso = Boolean(
            doc.querySelector(
                'textarea[name*="justificativaAcesso" i], textarea[id*="justificativaAcesso" i], ' +
                'textarea[name*="motivoAcesso" i], textarea[id*="motivoAcesso" i], ' +
                'form[name*="acessoProntuario" i], form[action*="AcessoProntuario" i]'
            )
        );
        if (temFormJustificativaAcesso) return true;

        const textoLimpo = (doc.body?.innerText || '').replace(/\s+/g, ' ').trim();
        return /justificativa\s+(?:de\s+|para\s+)?acesso\s+ao\s+prontu[áa]rio|solicita[çc][ãa]o\s+de\s+acesso\s+ao\s+prontu[áa]rio|acesso\s+ao\s+prontu[áa]rio\s+restrito|n[ãa]o\s+possui\s+permiss[ãa]o\s+para\s+visualizar\s+o\s+prontu[áa]rio|informe\s+a\s+justificativa\s+para\s+acessar\s+o\s+prontu[áa]rio/i.test(textoLimpo);
    }

    function domAtualExigePermissaoAcesso() {
        if (document.getElementById('queixa') || document.querySelector('#pesquisaAjax .card_atendimento')) {
            return false;
        }
        const temFormJustificativaAcesso = Boolean(
            document.querySelector(
                'textarea[name*="justificativaAcesso" i], textarea[id*="justificativaAcesso" i], ' +
                'textarea[name*="motivoAcesso" i], textarea[id*="motivoAcesso" i], ' +
                'form[name*="acessoProntuario" i], form[action*="AcessoProntuario" i]'
            )
        );
        if (temFormJustificativaAcesso) return true;

        const areaConteudo = document.getElementById('conteudo') || document.body;
        const textoConteudo = (areaConteudo?.innerText || '').replace(/\s+/g, ' ').trim();
        return /justificativa\s+(?:de\s+|para\s+)?acesso\s+ao\s+prontu[áa]rio|solicita[çc][ãa]o\s+de\s+acesso\s+ao\s+prontu[áa]rio|acesso\s+ao\s+prontu[áa]rio\s+restrito|n[ãa]o\s+possui\s+permiss[ãa]o\s+para\s+visualizar\s+o\s+prontu[áa]rio|informe\s+a\s+justificativa\s+para\s+acessar\s+o\s+prontu[áa]rio/i.test(textoConteudo);
    }

    function irParaPesquisarProntuarioComJustificativa(prontuario) {
        const prontLimpo = String(prontuario || '').replace(/\D/g, '');
        if (prontLimpo) {
            sessionStorage.setItem('gsus_auto_preencher_prontuario_pesquisa', prontLimpo);
        }
        window.location.href = '/gsus-integrado/pesquisarProntuario.do?action=iniciarProcesso';
    }

    if (window.location.href.includes('pesquisarProntuario.do') && sessionStorage.getItem('gsus_auto_preencher_prontuario_pesquisa')) {
        const prontAlvo = sessionStorage.getItem('gsus_auto_preencher_prontuario_pesquisa');
        sessionStorage.removeItem('gsus_auto_preencher_prontuario_pesquisa');

        setTimeout(() => {
            const campoPront = document.getElementById('codPaciente') || document.querySelector('input[name="codPaciente"]');
            if (campoPront) {
                campoPront.value = prontAlvo;
                campoPront.dispatchEvent(new Event('change', { bubbles: true }));
                campoPront.dispatchEvent(new Event('blur', { bubbles: true }));
                setTimeout(() => {
                    if (typeof win.botaoPesquisar === 'function') {
                        win.botaoPesquisar();
                    } else {
                        const btnPesq = document.getElementById('btnPesquisar') || document.querySelector('input[value="Pesquisar"]');
                        if (btnPesq) btnPesq.click();
                    }

                    // Aguarda a tabela de resultado aparecer e abre o prontuário do paciente
                    let tentAbrir = 0;
                    const intAbrir = setInterval(() => {
                        tentAbrir++;
                        const linkPac = document.querySelector('#list_tabela tr.list_cor_sim a, #list_tabela tr.list_cor_nao a');
                        if (linkPac) {
                            clearInterval(intAbrir);
                            linkPac.click();
                        } else if (tentAbrir > 25) {
                            clearInterval(intAbrir);
                        }
                    }, 300);
                }, 500);
            }
        }, 350);
    }

    // =========================================================================
    // MOTOR GM_XMLHTTPREQUEST (PORTAL DA TRANSPARÊNCIA + GEMINI + GOOGLE SHEETS)
    // =========================================================================
    function sanitizarUrlSemChave(url) {
        return String(url || '').replace(/([?&]key=)[^&]+/i, '$1[OCULTA]');
    }

    function gmFetchUnico(url, options = {}) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest !== 'function') {
                reject(new Error('GM_xmlhttpRequest indisponível'));
                return;
            }
            GM_xmlhttpRequest({
                method: options.method || 'GET',
                url,
                headers: options.headers || {},
                data: options.body || undefined,
                timeout: 45000,
                onload: (res) => resolve(res),
                onerror: (err) => reject(new Error(`Erro de rede ao acessar ${sanitizarUrlSemChave(url)}: ${err?.statusText || err?.error || 'sem conexão'}`)),
                ontimeout: () => reject(new Error(`Tempo limite esgotado ao acessar ${sanitizarUrlSemChave(url)}`))
            });
        });
    }

    async function gmFetch(url, options = {}) {
        try {
            return await gmFetchUnico(url, options);
        } catch (err1) {
            const msg1 = String(err1?.message || '');
            if (/background shutdown/i.test(msg1)) {
                await new Promise(r => setTimeout(r, 450));
                try {
                    return await gmFetchUnico(url, options);
                } catch (err2) {
                    const respFetch = await fetch(url, {
                        method: options.method || 'GET',
                        headers: options.headers || {},
                        body: options.body || undefined
                    });
                    const responseText = await respFetch.text();
                    return { status: respFetch.status, responseText };
                }
            }
            throw err1;
        }
    }

    // =========================================================================
    // INTEGRAÇÃO COM A PLANILHA DE LISTA DE ESPERA (GOOGLE SHEETS / APPS SCRIPT)
    // =========================================================================
    function abrirModalConfiguracaoListaEspera() {
        return new Promise((resolve) => {
            const existente = document.getElementById('gsus-modal-cfg-espera');
            if (existente) existente.remove();

            const urlAtual = localStorage.getItem('gsus_lista_espera_webapp_url') || '';

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-cfg-espera';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: rgba(0,0,0,0.5);
                z-index: 100012; display: flex; align-items: center; justify-content: center;
            `;

            const modal = document.createElement('div');
            modal.style.cssText = `
                background: #fff; border-radius: 10px; width: 510px; max-width: 94%;
                padding: 18px; box-shadow: 0 12px 35px rgba(0,0,0,0.3);
                font-family: 'Segoe UI', Arial, sans-serif; color: #222;
            `;

            modal.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #eee; padding-bottom:10px; margin-bottom:12px;">
                    <div style="font-size:15px; font-weight:bold; color:#1b7a46;">📋 Configurar Conexão — Planilha Lista de Espera</div>
                    <button id="fechar-cfg-espera" style="border:none; background:none; font-size:18px; cursor:pointer; color:#777;">✕</button>
                </div>

                <div style="font-size:12px; color:#444; line-height:1.5; margin-bottom:12px;">
                    1. Abra a planilha <b>Planilha de controle de pacientes - Triagens Grupos</b>.<br>
                    2. Vá em <b>Extensões &gt; Apps Script</b>, cole o código receptor e clique em <b>Implantar &gt; Nova implantação &gt; App da Web</b>.<br>
                    3. Cole abaixo a URL gerada (termina com <b>/exec</b>):
                </div>

                <input type="text" id="input-url-lista-espera" placeholder="https://script.google.com/macros/s/.../exec"
                       style="width:100%; box-sizing:border-box; padding:8px 10px; border:1px solid #bbb; border-radius:6px; font-size:12px; font-family:monospace; margin-bottom:14px;">

                <div style="display:flex; justify-content:flex-end; gap:8px;">
                    <button id="cancelar-cfg-espera" style="padding:8px 14px; background:#eee; color:#333; border:1px solid #ccc; border-radius:6px; cursor:pointer; font-size:12px;">Cancelar</button>
                    <button id="salvar-cfg-espera" style="padding:8px 16px; background:#1b7a46; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12px;">Salvar URL</button>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            const input = modal.querySelector('#input-url-lista-espera');
            input.value = urlAtual;
            input.focus();
            input.select();

            const fechar = (val) => {
                overlay.remove();
                resolve(val);
            };

            overlay.onclick = (e) => { if (e.target === overlay) fechar(null); };
            modal.querySelector('#fechar-cfg-espera').onclick = () => fechar(null);
            modal.querySelector('#cancelar-cfg-espera').onclick = () => fechar(null);

            modal.querySelector('#salvar-cfg-espera').onclick = () => {
                const val = input.value.trim();
                if (!val || !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(val)) {
                    alert('Cole uma URL válida de App da Web do Google Apps Script (começa com https://script.google.com/macros/s/ e termina com /exec).');
                    input.focus();
                    return;
                }
                localStorage.setItem('gsus_lista_espera_webapp_url', val);
                fechar(val);
            };
        });
    }

    async function obterUrlListaEspera(forcarModal = false) {
        const url = localStorage.getItem('gsus_lista_espera_webapp_url') || '';
        if (!url || forcarModal) {
            return await abrirModalConfiguracaoListaEspera();
        }
        return url;
    }

    function obterPacienteContextoAtual() {
        const prontInput = document.getElementById('codPaciente')?.value || document.querySelector('input[name="codPaciente"]')?.value || '';
        const pront = String(win.codPacienteDTO || prontInput || '').replace(/\D/g, '');

        let nome = String(win.nomePacienteDTO || '').trim();
        if (!nome) {
            const nomeInput = document.getElementById('nomePaciente')?.value || document.querySelector('input[name="nomePaciente"]')?.value || '';
            if (nomeInput.trim()) nome = nomeInput.trim();
        }
        if (!nome && pront) {
            const textoTopo = document.getElementById('conteudo')?.innerText || '';
            const mNome = textoTopo.match(/Paciente\s*:\s*\d+\s*-\s*([^\n\r|]+)/i) ||
                  textoTopo.match(/Nome\s*:\s*([A-ZÀ-Ú\s]{5,60})/i);
            if (mNome && mNome[1]) nome = mNome[1].trim();
        }

        const dtoParams = win.registrarAtendimentoDTO
        ? String(win.registrarAtendimentoDTO)
        : (pront ? `&codPacienteDTO=${pront}` : '');

        return { prontuario: pront, nome: nome.toUpperCase(), dtoParams };
    }

    async function coletarDadosIniciaisPacienteParaTriagem(agAlvo = null) {
        const ctxPacAtual = agAlvo
        ? {
            prontuario: String(agAlvo.prontuario || '').replace(/\D/g, ''),
            nome: String(agAlvo.nome || '').trim().toUpperCase(),
            dtoParams: agAlvo.prontuario ? `&codPacienteDTO=${String(agAlvo.prontuario).replace(/\D/g, '')}` : ''
        }
        : obterPacienteContextoAtual();

        const prontuario = ctxPacAtual.prontuario;
        const nome = ctxPacAtual.nome;

        let dataTriagem = (agAlvo && agAlvo.data)
        ? String(agAlvo.data).trim()
        : (prontuario ? (sessionStorage.getItem(`gsus_data_atendimento_clicado_${prontuario}`) || '') : '');

        if (!dataTriagem) {
            const dataCard = document.querySelector('#pesquisaAjax .card_atendimento .card_titulo, .pesquisa_prontuario_tabela_titulo td:last-child')?.textContent || '';
            const matchDataTela = dataCard.match(/(\d{2}\/\d{2}\/\d{4})/);
            if (matchDataTela) dataTriagem = matchDataTela[1];
        }
        if (!dataTriagem) dataTriagem = formatarDataBR(new Date());

        const profissional = capitalizarPrimeiroNome(detectarUsuarioLogadoTopo());

        const comTimeout = (promessa, ms, valorPadrao = null) =>
        Promise.race([
            promessa.catch(() => valorPadrao),
            new Promise(resolve => setTimeout(() => resolve(valorPadrao), ms))
        ]);

        const [resFunc, listaPac, docsContato] = await Promise.all([
            nome
            ? comTimeout(resolverTempoServicoServidor(prontuario, nome, false, false), 12000, null)
            : Promise.resolve(null),
            (agAlvo && prontuario)
            ? comTimeout(pesquisarPacientesNoSistemaGSUS({ prontuario }), 6000, [])
            : Promise.resolve([]),
            (prontuario && typeof obterDocumentosPessoaisPacienteGSUS === 'function')
            ? comTimeout(obterDocumentosPessoaisPacienteGSUS(prontuario, true), 7000, { dataNascimento: '', telefone: '', bairro: '', cidade: '' })
            : Promise.resolve({ dataNascimento: '', telefone: '', bairro: '', cidade: '' })
        ]);

        let dataNascCadastro = docsContato?.dataNascimento || '';
        let municipioLupa = '';
        if (Array.isArray(listaPac) && listaPac.length > 0) {
            const pacExato = listaPac.find(p => String(p.prontuario) === prontuario) || listaPac[0];
            if (!dataNascCadastro && pacExato?.nasc) dataNascCadastro = pacExato.nasc;
            if (pacExato?.municipio) municipioLupa = pacExato.municipio.replace(/\s*-\s*[A-Z]{2}$/i, '').trim();
        }

        const cards = Array.from(document.querySelectorAll('#pesquisaAjax .card_atendimento'));
        let cardAlvo = cards.find(c =>
                                  (c.querySelector('.tag_procedimento')?.textContent || '').toUpperCase().includes('PSICOLOGIA') &&
                                  (c.querySelector('.card_titulo')?.textContent || '').includes(dataTriagem)
                                 ) || cards.find(c =>
                                                 (c.querySelector('.tag_procedimento')?.textContent || '').toUpperCase().includes('PSICOLOGIA')
                                                ) || cards[0];

        let dadosPdf = null;
        let condutaTexto = (document.getElementById('conduta')?.value || '').trim();
        let queixaTexto = (document.getElementById('queixa')?.value || '').trim();

        const rawProt = sessionStorage.getItem('gsus_copia_protocolo');
        if (rawProt) {
            try {
                const parsed = JSON.parse(rawProt);
                if (!parsed.codPaciente || parsed.codPaciente === prontuario) {
                    dadosPdf = parsed;
                }
            } catch (e) {}
        }

        if ((!dadosPdf || !dadosPdf.campos) && prontuario) {
            try {
                const bkp = JSON.parse(localStorage.getItem(`gsus_backup_campos_prot_${prontuario}`) || 'null');
                if (bkp && bkp.campos) dadosPdf = bkp;
            } catch (e) {}
        }

        if (cardAlvo && (!dadosPdf || !dadosPdf.campos || Object.keys(dadosPdf.campos).length === 0 || !condutaTexto)) {
            const bodyDiv = cardAlvo.querySelector('.card_body');
            let htmlConteudoCard = bodyDiv && bodyDiv.querySelector('.pesquisa_prontuario_tabela_conteudo')
            ? bodyDiv.innerHTML
            : '';

            if (!htmlConteudoCard) {
                const header = cardAlvo.querySelector('.card_header');
                const onMouseDown = header ? (header.getAttribute('onmousedown') || '') : '';
                const matchArgs = onMouseDown.match(/listarConteudoPesquisaProntuario\('([^']*)',\s*'([^']*)',\s*'([^']*)'/);
                if (matchArgs && ctxPacAtual.dtoParams) {
                    try {
                        const urlItem = `/gsus-integrado/pesquisarProntuario.do?action=listarConteudo` +
                              `&codAgendamentoPesquisaProntuario=${matchArgs[1]}` +
                              `&codProntoAtendimentoPesquisaProntuario=${matchArgs[2]}` +
                              `&codInternacaoPesquisaProntuario=${matchArgs[3]}` +
                              ctxPacAtual.dtoParams;
                        const r = await comTimeout(fetch(urlItem, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                            body: 'tipoAdmissao=1'
                        }), 5000, null);
                        if (r) htmlConteudoCard = await r.text();
                    } catch (e) {}
                }
            }

            if (htmlConteudoCard) {
                const docCard = new DOMParser().parseFromString(htmlConteudoCard, 'text/html');
                docCard.querySelectorAll('.pesquisa_prontuario_tabela_conteudo tr').forEach(tr => {
                    const tipo = (tr.querySelector('.tipo')?.textContent || '').trim().toLowerCase();
                    const desc = (tr.querySelector('.descricao')?.textContent || '').trim();
                    if (!desc) return;
                    if (!condutaTexto && tipo.includes('conduta')) condutaTexto = desc;
                    if (!queixaTexto && tipo.includes('queixa principal')) queixaTexto = desc;
                });

                const linkPdf = Array.from(docCard.querySelectorAll('a[href*="emitirArquivoInfrassaude"]'))
                .find(a => /relat[óo]rio especializado/i.test((a.textContent || '') + ' ' + (a.getAttribute('title') || '')));

                if (linkPdf) {
                    const tituloLink = (linkPdf.getAttribute('title') || '') + ' ' + (linkPdf.textContent || '');
                    const matchCod = (linkPdf.getAttribute('href') || '').match(/emitirArquivoInfrassaude\('(\d+)'\)/);
                    if (matchCod) {
                        const pdfExtraido = await comTimeout(extrairDadosPdfProtocolo(matchCod[1], tituloLink), 6000, null);
                        if (pdfExtraido) {
                            pdfExtraido.codPaciente = prontuario;
                            pdfExtraido.isDependente = /dependente/i.test(tituloLink) || pdfExtraido.isDependente;
                            dadosPdf = pdfExtraido;
                            sessionStorage.setItem('gsus_copia_protocolo', serializarJsonImune(pdfExtraido));
                        }
                    }
                }
            }
        }

        if (!condutaTexto && prontuario) {
            try {
                const mem = JSON.parse(localStorage.getItem(`gsus_memoria_paciente_${prontuario}`) || 'null');
                if (mem) {
                    if (!condutaTexto && mem.conduta) condutaTexto = mem.conduta;
                    if (!queixaTexto && mem.queixa) queixaTexto = mem.queixa;
                }
            } catch (e) {}
        }

        const dataNascimentoFinal = dadosPdf?.dataNascimento || dataNascCadastro || '';
        let vinculo = dadosPdf?.isDependente ? 'Dependente' : 'Servidor';
        let instituicao = 'Policia Militar';
        let obsSugerida = '';
        let grauParentesco = '';
        let formatoModalidade = 'Presencial';
        let cargoDetectado = resFunc?.cargo || '';

        const codFormAtual = document.getElementById('codFormularioPersonalizado')?.value;
        if (codFormAtual === '358' || codFormAtual === '363') vinculo = 'Dependente';

        const tipoSalvoLocal = prontuario ? localStorage.getItem(`gsus_tipo_protocolo_paciente_${prontuario}`) : null;
        if (tipoSalvoLocal === 'dependente' || tipoSalvoLocal === '358' || tipoSalvoLocal === '363') {
            vinculo = 'Dependente';
        } else if (agAlvo && !resFunc && !dadosPdf) {
            vinculo = 'Dependente';
        }

        if (resFunc?.ehAposentado) {
            obsSugerida = 'Aposentado';
        }

        if (dadosPdf && dadosPdf.campos) {
            const c = dadosPdf.campos;
            if (!cargoDetectado && c['posto / graduacao / cargo']?.valor) {
                cargoDetectado = c['posto / graduacao / cargo'].valor.trim();
            }
            const condFuncional = (c['condicao funcional']?.valor || '').trim();
            if (/aposentado|inativo|reformado/i.test(condFuncional)) {
                obsSugerida = 'Aposentado';
            }
            if (c['grau de dependencia']?.valor) {
                grauParentesco = c['grau de dependencia'].valor.trim();
            }
            const modProt = (c['atendimento']?.valor || c['forma']?.valor || c['modalidade']?.valor || '').trim();
            if (/online|remoto|teleatendimento/i.test(modProt)) {
                formatoModalidade = 'Online';
            }
        }

        const fonteInst = [
            resFunc?.forca || '',
            dadosPdf?.campos?.['tipo de usuario']?.valor || '',
            dadosPdf?.campos?.['instituicao do titular do dependente']?.valor || '',
            cargoDetectado
        ].join(' ').toUpperCase();

        if (fonteInst.includes('QPPE')) instituicao = 'QPPE';
        else if (fonteInst.includes('CIVIL') || fonteInst.includes('QPPC') || fonteInst.includes('PCPR')) instituicao = 'Policia Civil';
        else if (fonteInst.includes('PENAL') || fonteInst.includes('QPPP') || fonteInst.includes('DEPEN')) instituicao = 'Policia Penal';
        else if (fonteInst.includes('BOMBEIRO') || fonteInst.includes('BMPR')) instituicao = 'Bombeiro Militar';
        else if (fonteInst.includes('CIENTIFICA') || fonteInst.includes('QPPO') || fonteInst.includes('PERITO')) instituicao = 'Policia Cientifica';
        else if (fonteInst.includes('MILITAR') || fonteInst.includes('PMPR')) instituicao = 'Policia Militar';

        let idadeNum = agAlvo ? calcularAnosCompletosDesde(dataNascimentoFinal) : obterIdadeRealPaciente(dataNascimentoFinal);
        if (idadeNum === null) {
            const textoTela = document.getElementById('conteudo')?.innerText || '';
            const mIdadeTela = textoTela.match(/(\d{1,3})\s*a\s*,?\s*\d{1,2}\s*m/i) ||
                  textoTela.match(/Idade\s*:\s*(\d{1,3})/i);
            if (mIdadeTela) {
                idadeNum = parseInt(mIdadeTela[1], 10);
            } else if (dadosPdf?.campos?.['idade']?.valor) {
                const mIdadeProt = dadosPdf.campos['idade'].valor.match(/(\d{1,3})/);
                if (mIdadeProt) idadeNum = parseInt(mIdadeProt[1], 10);
            }
        }
        const fase = inferirFasePorIdade(idadeNum);

        const textoAnaliseConduta = `${condutaTexto}\n${queixaTexto}`;
        let riscoDetectado = 'Moderado 3';
        const mRisco = textoAnaliseConduta.match(/\b(Baixo\s*[12]|Moderado\s*[34]|Alto\s*[56]|Baixo|Moderado|Alto)\b/i);
        if (mRisco) {
            const rNorm = mRisco[1].toLowerCase();
            if (rNorm.includes('baixo 1')) riscoDetectado = 'Baixo 1';
            else if (rNorm.includes('baixo 2') || rNorm === 'baixo') riscoDetectado = 'Baixo 2';
            else if (rNorm.includes('moderado 4')) riscoDetectado = 'Moderado 4';
            else if (rNorm.includes('moderado')) riscoDetectado = 'Moderado 3';
            else if (rNorm.includes('alto 6')) riscoDetectado = 'Alto 6';
            else if (rNorm.includes('alto')) riscoDetectado = 'Alto 5';
        }

        let modalidade1Detectada = 'Psicoterapia individual';
        if (/grupo/i.test(condutaTexto) && /individual/i.test(condutaTexto)) {
            modalidade1Detectada = 'Psicoterapia individual / grupo';
        } else if (/orienta[çc][ãa]o\s+parental/i.test(condutaTexto)) {
            modalidade1Detectada = 'Orientação parental';
        } else if (/escuta\s+susp/i.test(condutaTexto)) {
            modalidade1Detectada = 'Escuta SUSP';
        } else if (/psicoterapia\s+(?:em\s+)?grupo/i.test(condutaTexto)) {
            modalidade1Detectada = 'Grupo';
        }

        return {
            prontuario,
            profissional,
            nome,
            vinculo,
            forca: instituicao,
            dataNascimento: dataNascimentoFinal,
            fase,
            grauParentesco: vinculo === 'Dependente' ? grauParentesco : '',
            contato: docsContato?.telefone || '',
            prioridade: riscoDetectado,
            dataTriagem,
            modalidade1: modalidade1Detectada,
            bairro: docsContato?.bairro || '',
            municipio: docsContato?.cidade || municipioLupa || '',
            encaminhamentoOnline: '',
            modalidade2: formatoModalidade,
            obs: obsSugerida,
            acompanhamento: ''
        };
    }

    async function abrirModalEnviarListaEspera(agAlvo = null) {
        const webAppUrl = await obterUrlListaEspera(false);
        if (!webAppUrl) return;

        const existente = document.getElementById('gsus-modal-lista-espera');
        if (existente) existente.remove();

        const overlay = document.createElement('div');
        overlay.id = 'gsus-modal-lista-espera';
        overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(0,0,0,0.52);
            z-index: 100008; display: flex; align-items: center; justify-content: center;
        `;

        const modal = document.createElement('div');
        modal.style.cssText = `
            background: #fff; border-radius: 10px; width: 690px; max-width: 96%; max-height: 93vh;
            display: flex; flex-direction: column; overflow: hidden;
            box-shadow: 0 14px 38px rgba(0,0,0,0.32);
            font-family: 'Segoe UI', Arial, sans-serif; color: #222;
        `;

        modal.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:14px 18px; background:#1b7a46; color:#fff;">
                <div>
                    <div style="font-size:15px; font-weight:bold;">📋 Enviar Triagem para Lista de Espera (Google Sheets)</div>
                    <div style="font-size:11px; opacity:0.92; margin-top:2px;">Grava na próxima linha em branco (Col. K = Prioridade • Col. T = Risco em 6 níveis)</div>
                </div>
                <button id="fechar-modal-espera" style="border:none; background:none; font-size:20px; cursor:pointer; color:#fff;">✕</button>
            </div>
            <div id="corpo-modal-espera" style="padding:16px 18px; overflow-y:auto; flex:1; font-size:12px;">
                <div style="text-align:center; padding:45px 15px; color:#1b7a46; font-size:13px;">
                    ⏳ Consultando dados funcionais, data de nascimento, contato e endereço do paciente...
                </div>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
        modal.querySelector('#fechar-modal-espera').onclick = () => overlay.remove();

        let dados;
        try {
            dados = await coletarDadosIniciaisPacienteParaTriagem(agAlvo);
        } catch (errColeta) {
            console.error('Erro na coleta para Lista de Espera:', errColeta);
            dados = {
                prontuario: agAlvo ? String(agAlvo.prontuario || '').replace(/\D/g, '') : obterPacienteContextoAtual().prontuario,
                profissional: capitalizarPrimeiroNome(detectarUsuarioLogadoTopo()),
                nome: agAlvo ? String(agAlvo.nome || '').toUpperCase() : obterPacienteContextoAtual().nome,
                local: 'CAP JARDIM SOCIAL',
                vinculo: 'Servidor',
                forca: 'Policia Militar',
                dataNascimento: '',
                fase: 'Adulto',
                grauParentesco: '',
                contato: '',
                prioridade: 'Moderado 3',
                dataTriagem: (agAlvo && agAlvo.data) ? agAlvo.data : formatarDataBR(new Date()),
                modalidade1: 'Psicoterapia individual',
                bairro: '',
                municipio: '',
                encaminhamentoOnline: '',
                modalidade2: 'Presencial',
                obs: '',
                acompanhamento: ''
            };
        }

        const mapearRiscoParaPrioridadeColK_ = (riscoStr) => {
            const norm = String(riscoStr || '').toLowerCase();
            if (norm.includes('baixo') || /\b[12]\b/.test(norm)) return 'Baixo Risco';
            if (norm.includes('alto') || /\b[56]\b/.test(norm)) return 'Alto Risco';
            return 'Médio Risco';
        };

        const obterEstiloChipPrioridade_ = (prioColK) => {
            if (prioColK === 'Baixo Risco') return 'background:#dbeafe; color:#1d4ed8; border:1px solid #bfdbfe;';
            if (prioColK === 'Alto Risco') return 'background:#fee2e2; color:#b91c1c; border:1px solid #fecaca;';
            return 'background:#fef3c7; color:#92400e; border:1px solid #fde68a;';
        };

        const opcoesRisco6Niveis = ['Baixo 1', 'Baixo 2', 'Moderado 3', 'Moderado 4', 'Alto 5', 'Alto 6'];
        const riscoInicial = opcoesRisco6Niveis.includes(dados.risco)
            ? dados.risco
            : (opcoesRisco6Niveis.includes(dados.prioridade) ? dados.prioridade : 'Moderado 3');

        const selOpts = (lista, selecionado) => lista.map(item =>
            `<option value="${item}" ${item === selecionado ? 'selected' : ''}>${item}</option>`
        ).join('');

        modal.querySelector('#corpo-modal-espera').innerHTML = `
            <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:10px; margin-bottom:10px;">
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Prontuário (Col. A):</label>
                    <input type="text" id="esp-prontuario" class="gsus-censurar" value="${dados.prontuario}" style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Profissional (Col. B):</label>
                    <input type="text" id="esp-profissional" value="${dados.profissional}" style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Data da Triagem (Col. L):</label>
                    <input type="text" id="esp-data-triagem" value="${dados.dataTriagem}" style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                </div>
            </div>

            <div style="display:grid; grid-template-columns: 2fr 1fr; gap:10px; margin-bottom:10px;">
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Nome Completo do Paciente (Col. C):</label>
                    <input type="text" id="esp-nome" class="gsus-censurar" value="${dados.nome}" style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px; font-weight:bold;">
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#165C9F; margin-bottom:3px;">Data de Nascimento (Col. G):</label>
                    <input type="text" id="esp-nascimento" class="gsus-censurar" value="${dados.dataNascimento}" placeholder="DD/MM/AAAA" style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #93c5fd; background:#f8fbff; border-radius:5px; font-size:12px;">
                </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1.1fr 0.9fr 1.2fr; gap:10px; margin-bottom:10px;">
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Servidor/Dep. (Col. F):</label>
                    <select id="esp-vinculo" style="width:100%; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                        ${selOpts(['Servidor', 'Dependente'], dados.vinculo)}
                    </select>
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Força (Col. E):</label>
                    <select id="esp-forca" style="width:100%; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                        ${selOpts(['Policia Militar', 'Policia Civil', 'Policia Penal', 'Bombeiro Militar', 'Policia Cientifica', 'QPPE'], dados.forca)}
                    </select>
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">FASE (Col. H):</label>
                    <select id="esp-fase" style="width:100%; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                        ${selOpts(['Criança', 'Adolescente', 'Adulto', 'Idoso'], dados.fase)}
                    </select>
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Parentesco (Col. I):</label>
                    <input type="text" id="esp-parentesco" list="lista-parentesco-sug" value="${dados.grauParentesco}" placeholder="Cônjuge, Filho(a)..." style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                    <datalist id="lista-parentesco-sug">
                        <option value="Cônjuge / Companheiro(a)">
                        <option value="Filho(a) / Enteado(a)">
                        <option value="Pai / Mãe">
                        <option value="Outro">
                    </datalist>
                </div>
            </div>

            <div style="display:grid; grid-template-columns: 1.1fr 1fr 1fr; gap:10px; margin-bottom:10px;">
                <div>
                    <label style="display:block; font-weight:bold; color:#165C9F; margin-bottom:3px;">Contato (Col. J):</label>
                    <input type="text" id="esp-contato" class="gsus-censurar" value="${dados.contato}" placeholder="(41) 99999-9999" style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #93c5fd; background:#f8fbff; border-radius:5px; font-size:12px;">
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#165C9F; margin-bottom:3px;">Bairro (Col. N):</label>
                    <input type="text" id="esp-bairro" class="gsus-censurar" value="${dados.bairro}" placeholder="Bairro..." style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #93c5fd; background:#f8fbff; border-radius:5px; font-size:12px;">
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#165C9F; margin-bottom:3px;">Município (Col. O):</label>
                    <input type="text" id="esp-municipio" value="${dados.municipio}" placeholder="Ex: CURITIBA" style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #93c5fd; background:#f8fbff; border-radius:5px; font-size:12px;">
                </div>
            </div>

            <div style="display:grid; grid-template-columns: 1.15fr 1.15fr 0.95fr; gap:10px; margin-bottom:10px;">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:3px;">
                        <label style="font-weight:bold; color:#333;">Risco (Col. T):</label>
                        <span id="esp-badge-prio-colk"></span>
                    </div>
                    <select id="esp-prioridade" style="width:100%; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                        ${selOpts(opcoesRisco6Niveis, riscoInicial)}
                    </select>
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Modalidade (Col. M):</label>
                    <input type="text" id="esp-modalidade1" list="lista-mod1-sug" value="${dados.modalidade1}" placeholder="Ex: Psicoterapia individual" style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                    <datalist id="lista-mod1-sug">
                        <option value="Psicoterapia individual">
                        <option value="Psicoterapia individual / grupo">
                        <option value="Grupo">
                        <option value="Orientação parental">
                        <option value="Escuta SUSP">
                        <option value="Presencial">
                        <option value="Online">
                    </datalist>
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Modalidade (Col. Q):</label>
                    <input type="text" id="esp-modalidade2" list="lista-mod2-sug" value="${dados.modalidade2}" placeholder="Presencial / Online..." style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                    <datalist id="lista-mod2-sug">
                        <option value="Presencial">
                        <option value="Online">
                        <option value="Ambos (Presencial / Online)">
                        <option value="Psicoterapia individual">
                        <option value="Grupo">
                    </datalist>
                </div>
            </div>

            <div style="margin-bottom:10px;">
                <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Encaminhamento p/ atendimento online — Qual profissional? Local (Col. P):</label>
                <input type="text" id="esp-encam-online" value="${dados.encaminhamentoOnline}" placeholder="Deixe vazio se não houver, ou informe Profissional / Local..." style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
            </div>

            <div style="display:grid; grid-template-columns: 2fr 1fr; gap:10px; margin-bottom:14px;">
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">Obs. (Col. R):</label>
                    <input type="text" id="esp-obs" value="${dados.obs}" placeholder="Ex: Aposentado, disponibilidade manhã..." style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                </div>
                <div>
                    <label style="display:block; font-weight:bold; color:#333; margin-bottom:3px;">ACOMPANHAMENTO (Col. S):</label>
                    <input type="text" id="esp-acomp" value="${dados.acompanhamento}" placeholder="Deixe vazio p/ fila" style="width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                </div>
            </div>

            <button type="button" id="btn-confirmar-envio-espera" style="width:100%; padding:11px; background:#1b7a46; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:13px;">
                ✓ Gravar na Planilha (Próxima Linha em Branco)
            </button>
        `;

        const selVinculo = modal.querySelector('#esp-vinculo');
        const inpParentesco = modal.querySelector('#esp-parentesco');
        const atualizarEstadoParentesco = () => {
            const isDep = selVinculo.value === 'Dependente';
            inpParentesco.disabled = !isDep;
            inpParentesco.style.background = isDep ? '#fff' : '#f1f5f9';
            if (!isDep) inpParentesco.value = '';
        };
        selVinculo.onchange = atualizarEstadoParentesco;
        atualizarEstadoParentesco();

        const selRisco = modal.querySelector('#esp-prioridade');
        const badgePrioColK = modal.querySelector('#esp-badge-prio-colk');
        const atualizarPreviewPrioridadeColK = () => {
            const prioK = mapearRiscoParaPrioridadeColK_(selRisco.value);
            badgePrioColK.textContent = `Col. K: ${prioK}`;
            badgePrioColK.style.cssText = `font-size:10.5px; font-weight:700; padding:1px 7px; border-radius:999px; ${obterEstiloChipPrioridade_(prioK)}`;
        };
        selRisco.onchange = atualizarPreviewPrioridadeColK;
        atualizarPreviewPrioridadeColK();

        modal.querySelector('#btn-confirmar-envio-espera').onclick = async () => {
            const riscoEscolhido = modal.querySelector('#esp-prioridade').value.trim();
            const prioridadeColK = mapearRiscoParaPrioridadeColK_(riscoEscolhido);

            const payload = {
                prontuario: modal.querySelector('#esp-prontuario').value.trim(),
                profissional: modal.querySelector('#esp-profissional').value.trim(),
                nome: modal.querySelector('#esp-nome').value.trim().toUpperCase(),
                local: dados.local || 'CAP JARDIM SOCIAL',
                vinculo: modal.querySelector('#esp-vinculo').value.trim(),
                forca: modal.querySelector('#esp-forca').value.trim(),
                dataNascimento: modal.querySelector('#esp-nascimento').value.trim(),
                fase: modal.querySelector('#esp-fase').value.trim(),
                grauParentesco: modal.querySelector('#esp-vinculo').value === 'Dependente' ? modal.querySelector('#esp-parentesco').value.trim() : '',
                contato: modal.querySelector('#esp-contato').value.trim(),
                prioridade: prioridadeColK,
                dataTriagem: modal.querySelector('#esp-data-triagem').value.trim(),
                modalidade1: modal.querySelector('#esp-modalidade1').value.trim(),
                bairro: modal.querySelector('#esp-bairro').value.trim(),
                municipio: modal.querySelector('#esp-municipio').value.trim(),
                encaminhamentoOnline: modal.querySelector('#esp-encam-online').value.trim(),
                modalidade2: modal.querySelector('#esp-modalidade2').value.trim(),
                obs: modal.querySelector('#esp-obs').value.trim(),
                acompanhamento: modal.querySelector('#esp-acomp').value.trim(),
                risco: riscoEscolhido
            };

            if (!payload.nome) {
                alert('Informe o nome do paciente.');
                return;
            }

            const corpo = modal.querySelector('#corpo-modal-espera');
            corpo.innerHTML = `<div style="text-align:center; padding:45px 15px; color:#1b7a46; font-size:14px;">⏳ Gravando dados de <b>${payload.nome}</b> na planilha...</div>`;

            try {
                const resp = await gmFetch(webAppUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: serializarJsonImune(payload)
                });

                let resJson = null;
                try {
                    resJson = JSON.parse(resp.responseText || '{}');
                } catch (e) {}

                if (resJson && resJson.ok === false) {
                    throw new Error(resJson.erro || 'Erro retornado pelo Apps Script.');
                }

                overlay.remove();
                const infoLinha = resJson?.linha ? ` (Linha ${resJson.linha})` : '';
                alert(`✅ Paciente enviado com sucesso para a Lista de Espera${infoLinha}!\n• Prioridade (Col. K): ${prioridadeColK}\n• Risco (Col. T): ${riscoEscolhido}`);
            } catch (err) {
                corpo.innerHTML = `
                    <div style="background:#fdecea; border:1px solid #d93025; color:#a50e0e; padding:14px; border-radius:6px;">
                        <b>❌ Não foi possível gravar na planilha:</b><br><br>${err?.message || String(err)}
                    </div>
                `;
            }
        };
    }

    // =========================================================================
    // MODAL DE CONFIGURAÇÃO DA CHAVE API (COM ATALHO DIRETO PARA O AI STUDIO)
    // =========================================================================
    function abrirModalConfiguracaoIA() {
        return new Promise((resolve) => {
            const existente = document.getElementById('gsus-modal-config-ia');
            if (existente) existente.remove();

            const chaveAtual = localStorage.getItem('gsus_gemini_api_key') || '';

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-config-ia';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: rgba(0,0,0,0.5);
                z-index: 100010; display: flex; align-items: center; justify-content: center;
            `;

            const modal = document.createElement('div');
            modal.style.cssText = `
                background: #fff; border-radius: 10px; width: 460px; max-width: 94%;
                padding: 18px; box-shadow: 0 12px 35px rgba(0,0,0,0.3);
                font-family: 'Segoe UI', Arial, sans-serif; color: #222;
            `;

            modal.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #eee; padding-bottom:10px; margin-bottom:12px;">
                    <div style="font-size:15px; font-weight:bold; color:#0e6251;">🔑 Configurar Chave API — Google Gemini</div>
                    <button id="fechar-cfg-ia" style="border:none; background:none; font-size:18px; cursor:pointer; color:#777;">✕</button>
                </div>

                <div style="font-size:12px; color:#444; line-height:1.5; margin-bottom:12px;">
                    • A chave (começa com <b>AIza...</b>) fica salva apenas neste computador.<br>
                    • Todos os dados pessoais (nome, mãe, prontuário) são anonimizados antes do envio.
                </div>

                <a href="${CONFIG.urlAiStudioKeys}" target="_blank" rel="noopener noreferrer"
                   style="display:block; text-align:center; padding:9px 12px; margin-bottom:14px; background:#e8f0fe; color:#165C9F; border:1px solid #165C9F; border-radius:6px; text-decoration:none; font-weight:bold; font-size:12px;">
                    🔗 Abrir Google AI Studio (Gerar / Copiar Chave API) ↗
                </a>

                <div style="font-size:12px; font-weight:bold; color:#333; margin-bottom:5px;">Cole sua Chave de API abaixo:</div>
                <input type="text" id="input-chave-gemini" placeholder="AIza..."
                       style="width:100%; box-sizing:border-box; padding:8px 10px; border:1px solid #bbb; border-radius:6px; font-size:12px; font-family:monospace; margin-bottom:14px;">

                <div style="display:flex; justify-content:flex-end; gap:8px;">
                    <button id="cancelar-cfg-ia" style="padding:8px 14px; background:#eee; color:#333; border:1px solid #ccc; border-radius:6px; cursor:pointer; font-size:12px;">Cancelar</button>
                    <button id="salvar-cfg-ia" style="padding:8px 16px; background:#0e6251; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12px;">Salvar Chave</button>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            const input = modal.querySelector('#input-chave-gemini');
            input.value = chaveAtual;
            input.focus();
            input.select();

            const fechar = (valorRetorno) => {
                overlay.remove();
                resolve(valorRetorno);
            };

            overlay.onclick = (e) => { if (e.target === overlay) fechar(null); };
            modal.querySelector('#fechar-cfg-ia').onclick = () => fechar(null);
            modal.querySelector('#cancelar-cfg-ia').onclick = () => fechar(null);

            modal.querySelector('#salvar-cfg-ia').onclick = () => {
                const val = input.value.trim();
                if (!val) {
                    alert('Cole uma chave de API válida antes de salvar.');
                    input.focus();
                    return;
                }
                localStorage.setItem('gsus_gemini_api_key', val);
                fechar(val);
            };

            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') modal.querySelector('#salvar-cfg-ia').click();
                if (e.key === 'Escape') fechar(null);
            });
        });
    }

    async function obterChaveGemini(forcarModal = false) {
        const chave = localStorage.getItem('gsus_gemini_api_key') || '';
        if (!chave || forcarModal) {
            return await abrirModalConfiguracaoIA();
        }
        return chave;
    }

    // =========================================================================
    // ANÁLISE CLÍNICA POR IA (RESPEITANDO A PERMISSÃO DE ACESSO DO PRONTUÁRIO)
    // =========================================================================
    function anonimizarTextoClinico(texto, infoPaciente = {}) {
        if (!texto) return '';
        let limpo = String(texto);

        const nomePac = String(infoPaciente.nome || win.nomePacienteDTO || '').trim();
        const nomeMae = String(infoPaciente.mae || win.maePacienteDTO || '').trim();
        const pront = String(infoPaciente.prontuario || win.codPacienteDTO || '').trim();

        const escaparRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        if (nomePac) {
            limpo = limpo.replace(new RegExp(escaparRegex(nomePac), 'gi'), '[PACIENTE]');
            const partesNome = nomePac.split(/\s+/).filter(p => p.length > 3);
            if (partesNome.length > 0) {
                limpo = limpo.replace(new RegExp(`\\b${escaparRegex(partesNome[0])}\\b`, 'gi'), '[PACIENTE]');
            }
            if (partesNome.length > 1) {
                limpo = limpo.replace(new RegExp(`\\b${escaparRegex(partesNome[partesNome.length - 1])}\\b`, 'gi'), '[PACIENTE]');
            }
        }
        if (nomeMae) {
            limpo = limpo.replace(new RegExp(escaparRegex(nomeMae), 'gi'), '[MÃE]');
        }
        if (pront) {
            limpo = limpo.replace(new RegExp(`\\b${escaparRegex(pront)}\\b`, 'g'), '[PRONTUÁRIO]');
        }

        limpo = limpo.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF]');
        limpo = limpo.replace(/\(?\d{2}\)?\s*\d{4,5}-?\d{4}/g, '[TELEFONE]');
        return limpo;
    }

    async function resolverContextoProntuarioPaciente(pacienteAlvo = null) {
        if (!pacienteAlvo && win.registrarAtendimentoDTO) {
            if (domAtualExigePermissaoAcesso()) {
                throw criarErroPermissaoAcesso(win.codPacienteDTO);
            }
            return {
                dtoParams: String(win.registrarAtendimentoDTO),
                nome: String(win.nomePacienteDTO || ''),
                mae: String(win.maePacienteDTO || ''),
                prontuario: String(win.codPacienteDTO || ''),
                idade: String(win.idadePacienteDTO || 'Não informada'),
                sexo: String(win.sexoPacienteDTO || 'Não informado')
            };
        }

        const prontLimpo = String(pacienteAlvo?.prontuario || '').replace(/\D/g, '');
        if (!prontLimpo) {
            throw new Error('Prontuário do paciente não informado.');
        }

        await fetch('/gsus-integrado/pesquisarProntuario.do?action=iniciarProcesso');

        const formBuscaPac = new URLSearchParams();
        formBuscaPac.append('codPaciente', prontLimpo);
        formBuscaPac.append('nomePaciente', '');
        formBuscaPac.append('nomeMae', '');
        formBuscaPac.append('dataNascimento', '');
        formBuscaPac.append('cpf', '');
        formBuscaPac.append('cns', '');

        const respBusca = await fetch('/gsus-integrado/pesquisarProntuario.do?action=pesquisarPaciente', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formBuscaPac.toString()
        });
        const htmlBusca = await respBusca.text();

        if (htmlExigePermissaoAcessoProntuario(htmlBusca)) {
            throw criarErroPermissaoAcesso(prontLimpo);
        }

        let htmlTelaPront = htmlBusca;
        const matchAbrir = htmlBusca.match(/pesquisarProntuario\.do\?action=(carregarInterfacePesquisarProntuario[^'"\s)]+|exibirProntuario[^'"\s)]+)/i);
        if (matchAbrir) {
            const respTela = await fetch(`/gsus-integrado/pesquisarProntuario.do?action=${matchAbrir[1]}`);
            htmlTelaPront = await respTela.text();
        } else if (!htmlBusca.includes('registrarAtendimentoDTO') && !htmlBusca.includes('pesquisarProntuarioForm')) {
            const respDirect = await fetch(`/gsus-integrado/pesquisarProntuario.do?action=carregarInterfacePesquisarProntuario&codPaciente=${prontLimpo}`);
            htmlTelaPront = await respDirect.text();
        }

        if (htmlExigePermissaoAcessoProntuario(htmlTelaPront)) {
            throw criarErroPermissaoAcesso(prontLimpo);
        }

        const extrairVarJS = (html, nomeVar) => {
            const m = html.match(new RegExp(`var\\s+${nomeVar}\\s*=\\s*['"]([^'"]*)['"]`));
            return m ? m[1] : '';
        };

        const dtoParams = extrairVarJS(htmlTelaPront, 'registrarAtendimentoDTO') || `&codPacienteDTO=${prontLimpo}`;
        const idade = extrairVarJS(htmlTelaPront, 'idadePacienteDTO') || 'Não informada';
        const sexo = extrairVarJS(htmlTelaPront, 'sexoPacienteDTO') || 'Não informado';
        const mae = extrairVarJS(htmlTelaPront, 'maePacienteDTO') || '';
        const nome = extrairVarJS(htmlTelaPront, 'nomePacienteDTO') || String(pacienteAlvo?.nome || '');

        return {
            dtoParams,
            nome,
            mae,
            prontuario: prontLimpo,
            idade,
            sexo
        };
    }

    function textoPertenceAoProfissionalLogado(textoBruto) {
        const profLogadoNorm = normalizarTexto(detectarUsuarioLogadoTopo());
        if (!profLogadoNorm) return true;

        const textoNorm = normalizarTexto(textoBruto || '');
        if (!textoNorm) return false;
        if (textoNorm.includes(profLogadoNorm)) return true;

        // Fallback: confere primeiro nome + último sobrenome (caso haja abreviação de nome do meio)
        const partes = profLogadoNorm.split(' ').filter(p => p.length > 2);
        if (partes.length >= 2) {
            return textoNorm.includes(partes[0]) && textoNorm.includes(partes[partes.length - 1]);
        }
        return false;
    }

    async function coletarUltimasEvolucoesPsicologiaPaciente(limite = CONFIG.maxSessoesIA, pacienteAlvo = null) {
        const ctx = await resolverContextoProntuarioPaciente(pacienteAlvo);

        const formPesq = new URLSearchParams();
        formPesq.append('tipoAdmissao', '1');
        formPesq.append('codProcedimento', '');
        formPesq.append('idProfissional', '');
        formPesq.append('especialidadeProfissionalSaude', '');
        formPesq.append('codCbo', '');
        formPesq.append('codEas', '');
        formPesq.append('codCid', '');
        formPesq.append('dataInicial', '');
        formPesq.append('dataFinal', '');

        const respLista = await fetch(`/gsus-integrado/pesquisarProntuario.do?action=pesquisar&pesquisarProntuarioModal=${ctx.dtoParams}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formPesq.toString()
        });

        const htmlLista = await respLista.text();
        if (htmlExigePermissaoAcessoProntuario(htmlLista)) {
            throw criarErroPermissaoAcesso(ctx.prontuario);
        }

        const docLista = new DOMParser().parseFromString(htmlLista, 'text/html');
        const cards = Array.from(docLista.querySelectorAll('.card_atendimento'));

        const sessoesAlvo = [];
        cards.forEach((card, idx) => {
            const proc = (card.querySelector('.tag_procedimento')?.textContent || '').trim().toUpperCase();
            if (!proc.includes('ATENDIMENTO EM PSICOLOGIA')) return;

            const extrairCamposDoHtml = (html, tituloSessao, textoHeaderCard = '') => {
                if (htmlExigePermissaoAcessoProntuario(html)) {
                    throw criarErroPermissaoAcesso(ctx.prontuario);
                }
                const d = new DOMParser().parseFromString(html, 'text/html');
                const textoCompleto = textoHeaderCard + ' ' + (d.body?.innerText || '');
                if (!textoPertenceAoProfissionalLogado(textoCompleto)) {
                    return null;
                }

                const dataCab = (d.querySelector('.pesquisa_prontuario_tabela_titulo td:last-child')?.textContent || '').replace(/\s+/g, ' ').trim();
                const linhas = d.querySelectorAll('.pesquisa_prontuario_tabela_conteudo tr');

                const reg = {
                    titulo: tituloSessao,
                    cabecalho: dataCab,
                    queixa: '',
                    hma: '',
                    exameFisico: '',
                    conduta: ''
                };

                linhas.forEach(tr => {
                    const tipo = (tr.querySelector('.tipo')?.textContent || '').trim().toLowerCase();
                    const desc = (tr.querySelector('.descricao')?.textContent || '').trim();
                    if (!desc) return;

                    if (tipo.includes('queixa principal')) reg.queixa = desc;
                    else if (tipo.includes('história mórbida atual') || tipo.includes('historia morbida atual')) reg.hma = desc;
                    else if (tipo.includes('exame físico') || tipo.includes('exame fisico')) reg.exameFisico = desc;
                    else if (tipo.includes('conduta')) reg.conduta = desc;
                });

                return reg;
            };

            const titulo = (card.querySelector('.card_titulo')?.textContent || '').replace(/\s+/g, ' ').trim();
            const header = card.querySelector('.card_header');
            const onMouseDown = header ? (header.getAttribute('onmousedown') || '') : '';
            const matchArgs = onMouseDown.match(/listarConteudoPesquisaProntuario\('([^']*)',\s*'([^']*)',\s*'([^']*)'/);

            const bodyDiv = card.querySelector('.card_body');
            sessoesAlvo.push({
                indiceOriginal: idx,
                titulo,
                codAgendamento: matchArgs ? matchArgs[1] : '',
                codProntoAtendimento: matchArgs ? matchArgs[2] : '',
                codInternacao: matchArgs ? matchArgs[3] : '',
                htmlJaCarregado: bodyDiv && bodyDiv.querySelector('.pesquisa_prontuario_tabela_conteudo') ? bodyDiv.innerHTML : null
            });
        });

        if (sessoesAlvo.length === 0) {
            return { sessoes: [], ctx };
        }

        const candidatas = sessoesAlvo.slice(0, limite + 2);

        const extrairCamposDoHtml = (html, tituloSessao) => {
            if (htmlExigePermissaoAcessoProntuario(html)) {
                throw criarErroPermissaoAcesso(ctx.prontuario);
            }
            const d = new DOMParser().parseFromString(html, 'text/html');
            const dataCab = (d.querySelector('.pesquisa_prontuario_tabela_titulo td:last-child')?.textContent || '').replace(/\s+/g, ' ').trim();
            const linhas = d.querySelectorAll('.pesquisa_prontuario_tabela_conteudo tr');

            const reg = {
                titulo: tituloSessao,
                cabecalho: dataCab,
                queixa: '',
                hma: '',
                exameFisico: '',
                conduta: ''
            };

            linhas.forEach(tr => {
                const tipo = (tr.querySelector('.tipo')?.textContent || '').trim().toLowerCase();
                const desc = (tr.querySelector('.descricao')?.textContent || '').trim();
                if (!desc) return;

                if (tipo.includes('queixa principal')) reg.queixa = desc;
                else if (tipo.includes('história mórbida atual') || tipo.includes('historia morbida atual')) reg.hma = desc;
                else if (tipo.includes('exame físico') || tipo.includes('exame fisico')) reg.exameFisico = desc;
                else if (tipo.includes('conduta')) reg.conduta = desc;
            });

            return reg;
        };

        const promessas = candidatas.map(async (s) => {
            if (s.htmlJaCarregado) {
                return extrairCamposDoHtml(s.htmlJaCarregado, s.titulo);
            }
            const urlItem = `/gsus-integrado/pesquisarProntuario.do?action=listarConteudo` +
                  `&codAgendamentoPesquisaProntuario=${s.codAgendamento}` +
                  `&codProntoAtendimentoPesquisaProntuario=${s.codProntoAtendimento}` +
                  `&codInternacaoPesquisaProntuario=${s.codInternacao}` +
                  ctx.dtoParams;

            const r = await fetch(urlItem, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: formPesq.toString()
            });
            const h = await r.text();
            return extrairCamposDoHtml(h, s.titulo);
        });

        const resultados = await Promise.all(promessas);

        const sessoesFiltradas = resultados
        .filter(r => r.queixa || r.hma || r.exameFisico || r.conduta)
        .slice(0, limite)
        .reverse();

        if (sessoesFiltradas.length === 0 && sessoesAlvo.length > 0) {
            throw criarErroPermissaoAcesso(ctx.prontuario);
        }

        return { sessoes: sessoesFiltradas, ctx };
    }

    async function gerarAnaliseClinicaComGemini(apiKey, sessoesOrdenadas, ctxPaciente, onStatusModel) {
        const idadePac = ctxPaciente?.idade || 'Não informada';
        const sexoPac = ctxPaciente?.sexo || 'Não informado';

        const compiladoSessoes = sessoesOrdenadas.map((s, idx) => {
            const num = idx + 1;
            const bloco = [
                `--- SESSÃO ${num} (${s.cabecalho || s.titulo}) ---`,
                s.queixa ? `Queixa Principal: ${s.queixa}` : '',
                s.hma ? `História Mórbida Atual / Relato: ${s.hma}` : '',
                s.exameFisico ? `Exame Psíquico / Estado Mental: ${s.exameFisico}` : '',
                s.conduta ? `Conduta / Intervenção: ${s.conduta}` : ''
            ].filter(Boolean).join('\n');
            return anonimizarTextoClinico(bloco, ctxPaciente);
        }).join('\n\n');

        const promptSistema =
              `Você é um supervisor clínico de Psicologia apoiando um psicólogo ambulatorial do SUS.\n` +
              `Analise cronologicamente as últimas ${sessoesOrdenadas.length} sessões abaixo de um paciente (${sexoPac}, ${idadePac}), já anonimizadas.\n` +
              `Seja objetivo, técnico, acolhedor e clinicamente útil. Estruture a resposta exatamente nestes 4 tópicos:\n\n` +
              `1. RESUMO DAS ÚLTIMAS SESSÕES\n` +
              `(Síntese cronológica da evolução recente da trajetória terapêutica até a última sessão registrada.)\n\n` +
              `2. TEMAS CENTRAIS E DEMANDAS RECORRENTES\n` +
              `(Conflitos nucleares, gatilhos, dinâmicas interpessoais/laborais e padrões presentes nesse recorte.)\n\n` +
              `3. EVOLUÇÃO DOS SINTOMAS E ESTADO EMOCIONAL\n` +
              `(O que melhorou, o que permanece estável ou agravou, recursos de enfrentamento e eventuais pontos de atenção/risco.)\n\n` +
              `4. SUGESTÕES DE MANEJO E FOCO PARA A SESSÃO ATUAL\n` +
              `(Pontos práticos para investigar, aprofundar ou intervir no atendimento de hoje, considerando as abordagens já utilizadas.)\n\n` +
              `HISTÓRICO CLÍNICO (${sessoesOrdenadas.length} SESSÕES MAIS RECENTES):\n\n${compiladoSessoes}`;

        const payloadObj = {
            contents: [
                {
                    role: "user",
                    parts: [{ text: promptSistema }]
                }
            ],
            generationConfig: {
                temperature: 0.4,
                maxOutputTokens: 8192,
                thinkingConfig: {
                    thinkingBudget: 512
                }
            }
        };

        const bodyStr = serializarJsonImune(payloadObj);
        let ultimoErro = 'Nenhum modelo respondeu com sucesso.';

        for (const nomeModelo of CONFIG.modelosGemini) {
            if (typeof onStatusModel === 'function') {
                onStatusModel(nomeModelo.replace('models/', ''));
            }

            const urlApi = `https://generativelanguage.googleapis.com/v1beta/${nomeModelo}:generateContent?key=${encodeURIComponent(apiKey)}`;
            const resp = await gmFetch(urlApi, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: bodyStr
            });

            const raw = resp.responseText || '';
            let parsed;
            try {
                parsed = JSON.parse(raw);
            } catch (e) {
                ultimoErro = `Resposta não-JSON (HTTP ${resp.status}): ${raw.slice(0, 300)}`;
                continue;
            }

            const data = Array.isArray(parsed) ? parsed[0] : parsed;

            if (!data || data.error) {
                ultimoErro = data?.error?.message || raw.slice(0, 350) || `HTTP ${resp.status}`;
                if (/high demand|overloaded|try again|unavailable|not found|no longer available|not supported|permission|quota|thinking/i.test(ultimoErro) || resp.status === 503 || resp.status === 429) {
                    continue;
                }
                throw new Error(ultimoErro);
            }

            const candidate = data.candidates?.[0];
            const parts = candidate?.content?.parts || [];
            const textoGerado = parts
            .filter(p => !p.thought && typeof p.text === 'string')
            .map(p => p.text)
            .join('');

            if (textoGerado) {
                return { texto: textoGerado, modeloUsado: nomeModelo.replace('models/', '') };
            }

            ultimoErro = `Sem texto retornado (${nomeModelo}, finishReason: ${candidate?.finishReason || 'desconhecido'}).`;
        }

        throw new Error(ultimoErro);
    }

    function formatarMarkdownSimples(texto) {
        const escapado = texto
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

        return escapado
            .replace(/^(\d+\.\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ\s/()-]+)$/gm, '<div style="font-size:14px; font-weight:bold; color:#165C9F; margin:14px 0 6px 0; padding-bottom:4px; border-bottom:1px solid #dce4ec;">$1</div>')
            .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
            .replace(/^\s*[-*•]\s+(.+)$/gm, '<div style="margin:3px 0 3px 12px;">• $1</div>')
            .replace(/\n/g, '<br>');
    }

    // =========================================================================
    // NUVEM DE IDEIAS CLÍNICAS POR IA NA TELA DE AVALIAÇÃO (#queixa)
    // =========================================================================

    let _modelosDisponiveisCache = null;

    async function obterModelosGeminiAtivos(apiKey) {
        if (_modelosDisponiveisCache && _modelosDisponiveisCache.length > 0) {
            return _modelosDisponiveisCache;
        }
        try {
            const resp = await gmFetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
            const data = JSON.parse(resp.responseText || '{}');
            const lista = (data.models || [])
            .filter(m =>
                    Array.isArray(m.supportedGenerationMethods) &&
                    m.supportedGenerationMethods.includes('generateContent') &&
                    /gemini/i.test(m.name) &&
                    !/neon|argon|carbon|hydrogen|embedding|imagen|veo|tts|audio|robotics|computer-use|deep-research|image/i.test(m.name)
                   )
            .map(m => m.name);

            const prioridade = (nome) => {
                if (/2\.5-flash-lite/i.test(nome)) return 1;
                if (/2\.5-flash/i.test(nome)) return 2;
                if (/3.*flash/i.test(nome)) return 3;
                if (/2\.0-flash-lite/i.test(nome)) return 4;
                if (/2\.0-flash/i.test(nome)) return 5;
                if (/flash/i.test(nome)) return 6;
                if (/pro/i.test(nome)) return 7;
                return 8;
            };

            lista.sort((a, b) => prioridade(a) - prioridade(b));
            if (lista.length > 0) {
                _modelosDisponiveisCache = lista.slice(0, 6);
                return _modelosDisponiveisCache;
            }
        } catch (e) {}

        return [
            "models/gemini-2.5-flash-lite",
            "models/gemini-2.5-flash",
            "models/gemini-2.0-flash"
        ];
    }
    async function extrairNuvemIdeiasComGemini(apiKey, sessoesOrdenadas, ctxPaciente, onStatus = null) {
        const idadePac = ctxPaciente?.idade || 'Não informada';
        const sexoPac = ctxPaciente?.sexo || 'Não informado';

        const compilado = sessoesOrdenadas.map((s, idx) => {
            const bloco = [
                `--- SESSÃO ${idx + 1} (${s.cabecalho || s.titulo}) ---`,
                s.queixa ? `Queixa: ${s.queixa}` : '',
                s.hma ? `HMA: ${s.hma}` : '',
                s.exameFisico ? `Exame Psíquico: ${s.exameFisico}` : '',
                s.conduta ? `Conduta: ${s.conduta}` : ''
            ].filter(Boolean).join('\n');
            return anonimizarTextoClinico(bloco, ctxPaciente);
        }).join('\n\n');

        const prompt =
              `Você é um assistente clínico de Psicologia no SUS.\n` +
              `Com base nas últimas ${sessoesOrdenadas.length} sessões deste paciente (${sexoPac}, ${idadePac}), gere uma nuvem de ideias (tópicos/tags curtos de 2 a 6 palavras cada) para agilizar o preenchimento da evolução atual.\n` +
              `Retorne APENAS um JSON válido (sem markdown, sem crases) exatamente neste formato:\n` +
              `{\n` +
              `  "queixa": ["item 1", "item 2"],\n` +
              `  "hma": ["item 1", "item 2"],\n` +
              `  "exameFisico": ["item 1", "item 2"],\n` +
              `  "conduta": ["item 1", "item 2"]\n` +
              `}\n` +
              `Gere de 6 a 8 sugestões objetivas para cada um dos 4 campos, refletindo estritamente o histórico real do paciente.\n\n` +
              `HISTÓRICO:\n${compilado}`;

        const bodyStr = serializarJsonImune({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 2048
            }
        });

        const modelos = await obterModelosGeminiAtivos(apiKey);
        let ultimoErro = 'Nenhum modelo respondeu com sucesso.';

        for (const nomeModelo of modelos) {
            const modCurto = nomeModelo.replace('models/', '');
            if (typeof onStatus === 'function') onStatus(modCurto);

            const urlApi = `https://generativelanguage.googleapis.com/v1beta/${nomeModelo}:generateContent?key=${encodeURIComponent(apiKey)}`;

            let resp;
            try {
                resp = await Promise.race([
                    gmFetch(urlApi, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: bodyStr
                    }),
                    new Promise((_, rej) => setTimeout(() => rej(new Error(`Timeout de 20s no modelo ${modCurto}`)), 20000))
                ]);
            } catch (eTimeout) {
                ultimoErro = eTimeout.message;
                continue;
            }

            let parsed;
            try { parsed = JSON.parse(resp.responseText || ''); } catch (e) { continue; }
            const data = Array.isArray(parsed) ? parsed[0] : parsed;
            if (!data || data.error) {
                ultimoErro = `${modCurto}: ${data?.error?.message || `HTTP ${resp.status}`}`;
                continue;
            }

            const parts = data.candidates?.[0]?.content?.parts || [];
            const txt = parts.filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('').trim();
            if (txt) {
                const matchJson = txt.match(/\{[\s\S]*\}/);
                if (matchJson) {
                    try {
                        return JSON.parse(matchJson[0]);
                    } catch (eParse) {
                        ultimoErro = 'JSON inválido retornado pelo modelo.';
                    }
                }
            }
        }
        throw new Error(ultimoErro);
    }

    function preencherCampoEvolucaoSeguro(identificadores, rotulosTabela, valor, modo = 'substituir') {
        const novoTexto = String(valor || '').trim();
        if (!novoTexto) return false;

        let el = null;
        for (const idOuName of identificadores) {
            el = document.getElementById(idOuName) || document.querySelector(`textarea[name="${idOuName}"], input[name="${idOuName}"]`);
            if (el) break;
        }

        // Fallback: procura pela linha da tabela cujo rótulo corresponda (ex: "História Mórbida Atual")
        if (!el && rotulosTabela && rotulosTabela.length > 0) {
            const linhas = document.querySelectorAll('tr');
            for (const tr of linhas) {
                const txtLinha = normalizarTexto(tr.querySelector('td, th, label')?.textContent || '');
                if (rotulosTabela.some(r => txtLinha.includes(r))) {
                    const ta = tr.querySelector('textarea') || tr.nextElementSibling?.querySelector('textarea');
                    if (ta) {
                        el = ta;
                        break;
                    }
                }
            }
        }

        if (!el) return false;

        const finalVal = (modo === 'acrescentar' && el.value.trim())
        ? `${el.value.trim()}\n${novoTexto}`
            : novoTexto;

    el.focus();
    el.value = finalVal;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
    return true;
}

    async function redigirEvolucaoComChipsGemini(apiKey, selecionados, notaLivre, ctxPaciente) {
        const listaQ = (selecionados?.queixa || []).join('; ');
        const listaH = (selecionados?.hma || []).join('; ');
        const listaE = (selecionados?.exameFisico || []).join('; ');
        const listaC = (selecionados?.conduta || []).join('; ');
        const obsLimpa = notaLivre ? anonimizarTextoClinico(notaLivre, ctxPaciente) : '';

        const secoesSolicitadas = [];
        if (listaQ) secoesSolicitadas.push(`"queixa": redigir usando APENAS os tópicos: ${listaQ}`);
        if (listaH || obsLimpa) secoesSolicitadas.push(`"hma": redigir usando APENAS os tópicos: ${[listaH, obsLimpa].filter(Boolean).join('; ')}`);
        if (listaE) secoesSolicitadas.push(`"exameFisico": redigir usando APENAS os tópicos: ${listaE}`);
        if (listaC) secoesSolicitadas.push(`"conduta": redigir usando APENAS os tópicos: ${listaC}`);

        const prompt =
              `Você é um redator de prontuário clínico em Psicologia no SUS.\n` +
              `Conecte em frases clínicas objetivas, neutras e formais os tópicos exatos fornecidos abaixo, sem inventar fatos, sintomas ou gravidade.\n` +
              `Para campos NÃO listados abaixo, retorne string vazia "".\n\n` +
              `CAMPOS PARA REDIGIR:\n` +
              secoesSolicitadas.map(s => `- ${s}`).join('\n') +
              `\n\nRetorne APENAS um objeto JSON válido (sem markdown, sem crases) com as chaves "queixa", "hma", "exameFisico" e "conduta".`;

        const bodyStr = serializarJsonImune({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 2048
            }
        });

        const limparTextoGerado = (val) => {
            const s = String(val || '').trim();
            if (!s || /^\[?inserir texto/i.test(s) || s === '...' || s === '""') return '';
            return s;
        };

        const modelos = await obterModelosGeminiAtivos(apiKey);
        let ultimoErro = 'Falha ao redigir evolução.';

        for (const nomeModelo of modelos) {
            const modCurto = nomeModelo.replace('models/', '');
            const urlApi = `https://generativelanguage.googleapis.com/v1beta/${nomeModelo}:generateContent?key=${encodeURIComponent(apiKey)}`;

            let resp;
            try {
                resp = await Promise.race([
                    gmFetch(urlApi, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: bodyStr
                    }),
                    new Promise((_, rej) => setTimeout(() => rej(new Error(`Timeout de 20s no modelo ${modCurto}`)), 20000))
                ]);
            } catch (eTimeout) {
                ultimoErro = eTimeout.message;
                continue;
            }

            let parsed;
            try { parsed = JSON.parse(resp.responseText || ''); } catch (e) { continue; }
            const data = Array.isArray(parsed) ? parsed[0] : parsed;
            if (!data || data.error) {
                ultimoErro = `${modCurto}: ${data?.error?.message || `HTTP ${resp.status}`}`;
                continue;
            }

            const parts = data.candidates?.[0]?.content?.parts || [];
            const txt = parts
            .filter(p => !p.thought && typeof p.text === 'string')
            .map(p => p.text)
            .join('')
            .trim();

            if (txt) {
                const matchJson = txt.match(/\{[\s\S]*\}/);
                if (matchJson) {
                    try {
                        const obj = JSON.parse(matchJson[0]);
                        const resultado = {
                            queixa: listaQ ? limparTextoGerado(obj.queixa || obj.queixaPrincipal) : '',
                            hma: (listaH || obsLimpa) ? limparTextoGerado(obj.hma || obj.historiaMorbidaAtual || obj.historiaMorbida) : '',
                            exameFisico: listaE ? limparTextoGerado(obj.exameFisico || obj.examePsiquico) : '',
                            conduta: listaC ? limparTextoGerado(obj.conduta) : ''
                        };

                        if (resultado.queixa || resultado.hma || resultado.exameFisico || resultado.conduta) {
                            return resultado;
                        }
                    } catch (eParse) {
                        ultimoErro = 'JSON inválido retornado pelo modelo.';
                    }
                }
            }
        }
        throw new Error(ultimoErro);
    }

    function iniciarPainelNuvemIdeiasAvaliacao() {
        const campoQueixa = document.getElementById('queixa');
        if (!campoQueixa || document.getElementById('gsus-nuvem-ideias-box')) return;

        const formAlvo = campoQueixa.closest('form') || campoQueixa.closest('table')?.parentElement || campoQueixa.parentElement;
        if (!formAlvo) return;

        const box = document.createElement('div');
        box.id = 'gsus-nuvem-ideias-box';
        box.style.cssText = `
            margin: 10px 265px 14px 12px;
            padding: 12px 14px;
            max-width: calc(100% - 280px);
            box-sizing: border-box;
            background: #f4f9f8; border: 2px solid #0e6251; border-radius: 8px;
            font-family: 'Segoe UI', Arial, sans-serif; text-align: left;
            box-shadow: 0 3px 10px rgba(0,0,0,0.08);
        `;

    box.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;">
                    <button type="button" id="btn-carregar-nuvem-ia" style="padding:6px 12px; background:#0e6251; color:#fff; border:none; border-radius:5px; cursor:pointer; font-weight:bold; font-size:12px;">
                        ✨ Gerar Nuvem de Ideias
                    </button>
                    <button type="button" id="btn-minimizar-nuvem-ia" style="padding:6px 9px; background:#e2e8f0; color:#333; border:none; border-radius:5px; cursor:pointer; font-size:11px; display:none;">
                        Ocultar
                    </button>
                    <span style="font-size:14px; font-weight:bold; color:#0e6251;">☁️ Nuvem de Ideias Clínicas (IA — Últimas ${CONFIG.maxSessoesIA} sessões)</span>
                    <span style="font-size:11px; color:#555;">Selecione os tópicos e a IA redige a evolução nos 4 campos</span>
                </div>
            </div>
            <div id="corpo-nuvem-ideias" style="display:none; margin-top:12px; border-top:1px solid #cce3de; padding-top:10px;"></div>
        `;

    formAlvo.parentNode.insertBefore(box, formAlvo);

    const btnCarregar = box.querySelector('#btn-carregar-nuvem-ia');
    const btnMinimizar = box.querySelector('#btn-minimizar-nuvem-ia');
    const corpo = box.querySelector('#corpo-nuvem-ideias');

    const selecionados = {
        queixa: new Set(),
        hma: new Set(),
        exameFisico: new Set(),
        conduta: new Set()
    };
    let ctxPacienteCache = null;

    btnMinimizar.onclick = () => {
        const oculto = corpo.style.display === 'none';
        corpo.style.display = oculto ? 'block' : 'none';
        btnMinimizar.innerText = oculto ? 'Ocultar' : 'Mostrar';
    };

    btnCarregar.onclick = async () => {
        const apiKey = await obterChaveGemini(false);
        if (!apiKey) return;

        corpo.style.display = 'block';
        btnMinimizar.style.display = 'inline-block';
        btnMinimizar.innerText = 'Ocultar';
        btnCarregar.disabled = true;
        btnCarregar.innerText = '⏳ Buscando histórico...';

        corpo.innerHTML = `<div id="status-nuvem-ia" style="text-align:center; padding:18px; color:#0e6251; font-size:12px;">⏳ Etapa 1/2: Coletando últimas ${CONFIG.maxSessoesIA} sessões no GSUS...</div>`;
        const atualizarStatus = (msg) => {
            const elSt = corpo.querySelector('#status-nuvem-ia');
            if (elSt) elSt.innerHTML = msg;
        };

        try {
            let sessoes = [];
            let ctx = null;

            try {
                const resColeta = await Promise.race([
                    coletarUltimasEvolucoesPsicologiaPaciente(CONFIG.maxSessoesIA, null),
                    new Promise((_, rej) => setTimeout(() => rej(new Error('Timeout na coleta do GSUS')), 15000))
                ]);
                sessoes = resColeta.sessoes || [];
                ctx = resColeta.ctx || null;
            } catch (errColeta) {
                const qAtual = (document.getElementById('queixa')?.value || '').trim();
                const hAtual = (document.getElementById('historiaMorbidaAtual')?.value || '').trim();
                const eAtual = (document.getElementById('exameFisico')?.value || '').trim();
                const cAtual = (document.getElementById('conduta')?.value || '').trim();
                if (qAtual || hAtual || eAtual || cAtual) {
                    sessoes = [{
                        cabecalho: 'Último registro',
                        queixa: qAtual,
                        hma: hAtual,
                        exameFisico: eAtual,
                        conduta: cAtual
                    }];
                    ctx = obterPacienteContextoAtual();
                } else {
                    throw errColeta;
                }
            }

            ctxPacienteCache = ctx;

            if (sessoes.length === 0) {
                corpo.innerHTML = `<div style="color:#666; font-size:12px; padding:8px;">Nenhuma sessão anterior de Psicologia encontrada para gerar sugestões.</div>`;
                btnCarregar.disabled = false;
                btnCarregar.innerText = '🔄 Tentar Novamente';
                return;
            }

            const nuvem = await extrairNuvemIdeiasComGemini(apiKey, sessoes, ctx, (mod) => {
                atualizarStatus(`🧠 Etapa 2/2: Gerando nuvem de ideias com <b>${mod}</b> (${sessoes.length} sessão(ões))...`);
            });

            selecionados.queixa.clear();
            selecionados.hma.clear();
            selecionados.exameFisico.clear();
            selecionados.conduta.clear();

            const secoes = [
                { chave: 'queixa', titulo: '1. Queixa Principal', cor: '#165C9F' },
                { chave: 'hma', titulo: '2. História Mórbida Atual (HMA)', cor: '#7d3c98' },
                { chave: 'exameFisico', titulo: '3. Exame Físico / Psíquico', cor: '#117864' },
                { chave: 'conduta', titulo: '4. Conduta', cor: '#b9770e' }
            ];

            corpo.innerHTML = `
                    <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; margin-bottom:10px;">
                        ${secoes.map(sec => {
                    const lista = Array.isArray(nuvem[sec.chave]) ? nuvem[sec.chave] : [];
                    return `
                                <div style="background:#fff; border:1px solid #d5e5e2; border-radius:6px; padding:8px 10px;">
                                    <div style="font-size:12px; font-weight:bold; color:${sec.cor}; margin-bottom:6px;">${sec.titulo}</div>
                                    <div class="chips-container" data-campo="${sec.chave}" style="display:flex; flex-wrap:wrap; gap:5px;">
                                        ${lista.map(item => `
                                            <button type="button" class="gsus-chip-ideia" data-campo="${sec.chave}" data-texto="${item.replace(/"/g, '&quot;')}"
                                                style="padding:4px 9px; border-radius:14px; border:1px solid #cbd5e1; background:#f8fafc; color:#222; font-size:11px; cursor:pointer; transition:all 0.12s;">
                                                + ${item}
                                            </button>
                                        `).join('')}
                                    </div>
                                </div>
                            `;
                }).join('')}
                    </div>

                    <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; background:#fff; padding:8px 10px; border-radius:6px; border:1px solid #d5e5e2;">
                        <input type="text" id="inp-nota-extra-nuvem" placeholder="Opcional: acrescente algum detalhe da sessão de hoje para a IA incluir..."
                            style="flex:1; min-width:220px; padding:6px 9px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                        <select id="sel-modo-insercao-nuvem" style="padding:6px 8px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                            <option value="substituir">Substituir campos selecionados</option>
                            <option value="acrescentar">Acrescentar ao texto existente</option>
                        </select>
                        <button type="button" id="btn-redigir-com-chips" style="padding:7px 14px; background:#1b7a46; color:#fff; border:none; border-radius:5px; cursor:pointer; font-weight:bold; font-size:12px;">
                            ✍️ Redigir Evolução (0 selecionados)
                        </button>
                    </div>
                `;

                const btnRedigir = corpo.querySelector('#btn-redigir-com-chips');
                const atualizarContador = () => {
                    const total = selecionados.queixa.size + selecionados.hma.size + selecionados.exameFisico.size + selecionados.conduta.size;
                    btnRedigir.innerText = `✍️ Redigir Evolução (${total} selecionado${total === 1 ? '' : 's'})`;
                };

                corpo.querySelectorAll('.gsus-chip-ideia').forEach(chip => {
                    chip.onclick = () => {
                        const campo = chip.dataset.campo;
                        const texto = chip.dataset.texto;
                        if (selecionados[campo].has(texto)) {
                            selecionados[campo].delete(texto);
                            chip.style.background = '#f8fafc';
                            chip.style.color = '#222';
                            chip.style.borderColor = '#cbd5e1';
                            chip.style.fontWeight = 'normal';
                            chip.innerText = `+ ${texto}`;
                        } else {
                            selecionados[campo].add(texto);
                            chip.style.background = '#0e6251';
                            chip.style.color = '#fff';
                            chip.style.borderColor = '#0e6251';
                            chip.style.fontWeight = 'bold';
                            chip.innerText = `✓ ${texto}`;
                        }
                        atualizarContador();
                    };
                });

                btnRedigir.onclick = async () => {
                    const total = selecionados.queixa.size + selecionados.hma.size + selecionados.exameFisico.size + selecionados.conduta.size;
                    const notaLivre = corpo.querySelector('#inp-nota-extra-nuvem').value.trim();
                    if (total === 0 && !notaLivre) {
                        alert('Selecione pelo menos um tópico na nuvem de ideias ou escreva uma observação.');
                        return;
                    }

                    btnRedigir.disabled = true;
                    btnRedigir.innerText = '⏳ Redigindo texto clínico...';

                    try {
                        const textos = await redigirEvolucaoComChipsGemini(apiKey, {
                            queixa: Array.from(selecionados.queixa),
                            hma: Array.from(selecionados.hma),
                            exameFisico: Array.from(selecionados.exameFisico),
                            conduta: Array.from(selecionados.conduta)
                        }, notaLivre, ctxPacienteCache);

                        const modo = corpo.querySelector('#sel-modo-insercao-nuvem').value;
                        let qtdPreenchidos = 0;

                        if (preencherCampoEvolucaoSeguro(['queixa', 'queixaPrincipal'], ['queixa principal'], textos.queixa, modo)) qtdPreenchidos++;
                        if (preencherCampoEvolucaoSeguro(['historiaMorbidaAtual', 'historiaMorbida', 'hma'], ['historia morbida atual'], textos.hma, modo)) qtdPreenchidos++;
                        if (preencherCampoEvolucaoSeguro(['exameFisico', 'exame'], ['exame fisico'], textos.exameFisico, modo)) qtdPreenchidos++;
                        if (preencherCampoEvolucaoSeguro(['conduta'], ['conduta'], textos.conduta, modo)) qtdPreenchidos++;

                        if (qtdPreenchidos === 0) {
                            const resumoTexto = [
                                textos.queixa ? `QUEIXA PRINCIPAL:\n${textos.queixa}` : '',
                                textos.hma ? `HISTÓRIA MÓRBIDA ATUAL:\n${textos.hma}` : '',
                                textos.exameFisico ? `EXAME FÍSICO / PSÍQUICO:\n${textos.exameFisico}` : '',
                                textos.conduta ? `CONDUTA:\n${textos.conduta}` : ''
                            ].filter(Boolean).join('\n\n');

                            if (resumoTexto) {
                                navigator.clipboard?.writeText(resumoTexto);
                                alert(`⚠️ Não localizei os campos automaticamente nesta tela, mas o texto já foi copiado para sua área de transferência (Ctrl+V):\n\n${resumoTexto}`);
                            } else {
                                alert('⚠️ A IA retornou o texto vazio. Tente selecionar mais um tópico ou clicar novamente em Redigir Evolução.');
                            }
                        }
                    } catch (err) {
                        alert(`❌ Erro ao redigir evolução:\n\n${err?.message || String(err)}`);
                    } finally {
                        btnRedigir.disabled = false;
                        atualizarContador();
                    }
                };

                btnCarregar.disabled = false;
                btnCarregar.innerText = '🔄 Atualizar Ideias';
            } catch (err) {
                corpo.innerHTML = `<div style="background:#fdecea; border:1px solid #d93025; color:#a50e0e; padding:10px; border-radius:5px; font-size:12px;">❌ ${sanitizarUrlSemChave(err?.message || String(err))}</div>`;
                btnCarregar.disabled = false;
                btnCarregar.innerText = '🔄 Tentar Novamente';
            }
        };
}

    // =========================================================================
    // CONSULTA AUTOMÁTICA AO PORTAL DA TRANSPARÊNCIA PR (ATIVO E APOSENTADO)
    // =========================================================================
    function extrairQuadroFuncionalPortal(textoOriginal) {
        const textoNorm = (textoOriginal || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (textoNorm.includes('QPPP') || textoNorm.includes('POLICIA PENAL')) return 'QPPP - Polícia Penal';
        if (textoNorm.includes('BM - QUADRO DO BOMBEIRO MILITAR') || textoNorm.includes('BM - BOMBEIRO MILITAR') || textoNorm.includes('BMPR')) return 'BMPR - Bombeiro Militar';
        if (textoNorm.includes('PM - POLICIA MILITAR') || textoNorm.includes('PMPR')) return 'PMPR - Polícia Militar';
        if (textoNorm.includes('QPPO')) return 'QPPO - Peritos Oficiais';
        if (textoNorm.includes('QPPC') || textoNorm.includes('POLICIA CIVIL')) return 'QPPC - Polícia Civil';
        if (textoNorm.includes('QFEB')) return 'QFEB - Educação Básica';
        if (textoNorm.includes('QPPE')) return 'QPPE - Quadro Próprio Poder Executivo';
        return null;
    }

    async function consultarAdmissaoTransparenciaPR(nomeServidor) {
        const nomeLimpo = (nomeServidor || '').trim().toUpperCase();
        if (!nomeLimpo) return null;

        const TABELA_VENCIMENTOS_PR = [
            // PMPR / BMPR - OFICIAIS
            { quadros: ['PMPR', 'BMPR'], cargo: 'CORONEL', valor: 41318.62 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CORONEL', valor: 38399.30 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CORONEL', valor: 35479.98 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CORONEL', valor: 32560.68 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CORONEL', valor: 29641.34 },
            { quadros: ['PMPR', 'BMPR'], cargo: 'TENENTE-CORONEL', valor: 39372.40 }, { quadros: ['PMPR', 'BMPR'], cargo: 'TENENTE-CORONEL', valor: 36592.12 }, { quadros: ['PMPR', 'BMPR'], cargo: 'TENENTE-CORONEL', valor: 33811.78 }, { quadros: ['PMPR', 'BMPR'], cargo: 'TENENTE-CORONEL', valor: 31031.49 }, { quadros: ['PMPR', 'BMPR'], cargo: 'TENENTE-CORONEL', valor: 28251.21 },
            { quadros: ['PMPR', 'BMPR'], cargo: 'MAJOR', valor: 37169.12 }, { quadros: ['PMPR', 'BMPR'], cargo: 'MAJOR', valor: 34546.22 }, { quadros: ['PMPR', 'BMPR'], cargo: 'MAJOR', valor: 31923.29 }, { quadros: ['PMPR', 'BMPR'], cargo: 'MAJOR', valor: 29300.35 }, { quadros: ['PMPR', 'BMPR'], cargo: 'MAJOR', valor: 26677.44 },
            { quadros: ['PMPR', 'BMPR'], cargo: 'CAPITÃO', valor: 35420.51 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CAPITÃO', valor: 32922.49 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CAPITÃO', valor: 30424.46 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CAPITÃO', valor: 27926.46 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CAPITÃO', valor: 25428.43 },
            { quadros: ['PMPR', 'BMPR'], cargo: '1º TENENTE', valor: 24567.03 }, { quadros: ['PMPR', 'BMPR'], cargo: '1º TENENTE', valor: 22844.26 }, { quadros: ['PMPR', 'BMPR'], cargo: '1º TENENTE', valor: 21121.48 }, { quadros: ['PMPR', 'BMPR'], cargo: '1º TENENTE', valor: 19398.70 }, { quadros: ['PMPR', 'BMPR'], cargo: '1º TENENTE', valor: 17675.96 },
            { quadros: ['PMPR', 'BMPR'], cargo: '2º TENENTE', valor: 21421.10 }, { quadros: ['PMPR', 'BMPR'], cargo: '2º TENENTE', valor: 19923.07 }, { quadros: ['PMPR', 'BMPR'], cargo: '2º TENENTE', valor: 18424.98 }, { quadros: ['PMPR', 'BMPR'], cargo: '2º TENENTE', valor: 16926.94 }, { quadros: ['PMPR', 'BMPR'], cargo: '2º TENENTE', valor: 15428.84 },
            // PMPR / BMPR - PRAÇAS
            { quadros: ['PMPR', 'BMPR'], cargo: 'SUBTENENTE', valor: 15487.59 }, { quadros: ['PMPR', 'BMPR'], cargo: 'SUBTENENTE', valor: 14422.13 }, { quadros: ['PMPR', 'BMPR'], cargo: 'SUBTENENTE', valor: 13356.63 }, { quadros: ['PMPR', 'BMPR'], cargo: 'SUBTENENTE', valor: 12291.13 }, { quadros: ['PMPR', 'BMPR'], cargo: 'SUBTENENTE', valor: 11225.66 },
            { quadros: ['PMPR', 'BMPR'], cargo: '1º SARGENTO', valor: 12066.94 }, { quadros: ['PMPR', 'BMPR'], cargo: '1º SARGENTO', valor: 11248.42 }, { quadros: ['PMPR', 'BMPR'], cargo: '1º SARGENTO', valor: 10429.85 }, { quadros: ['PMPR', 'BMPR'], cargo: '1º SARGENTO', valor: 9611.34 }, { quadros: ['PMPR', 'BMPR'], cargo: '1º SARGENTO', valor: 8792.78 },
            { quadros: ['PMPR', 'BMPR'], cargo: '2º SARGENTO', valor: 11339.29 }, { quadros: ['PMPR', 'BMPR'], cargo: '2º SARGENTO', valor: 10573.13 }, { quadros: ['PMPR', 'BMPR'], cargo: '2º SARGENTO', valor: 9806.95 }, { quadros: ['PMPR', 'BMPR'], cargo: '2º SARGENTO', valor: 9040.77 }, { quadros: ['PMPR', 'BMPR'], cargo: '2º SARGENTO', valor: 8274.61 },
            { quadros: ['PMPR', 'BMPR'], cargo: '3º SARGENTO', valor: 10769.01 }, { quadros: ['PMPR', 'BMPR'], cargo: '3º SARGENTO', valor: 10049.33 }, { quadros: ['PMPR', 'BMPR'], cargo: '3º SARGENTO', valor: 9329.68 }, { quadros: ['PMPR', 'BMPR'], cargo: '3º SARGENTO', valor: 8610.04 }, { quadros: ['PMPR', 'BMPR'], cargo: '3º SARGENTO', valor: 7890.36 },
            { quadros: ['PMPR', 'BMPR'], cargo: 'CABO', valor: 9699.22 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CABO', valor: 8859.46 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CABO', valor: 8285.76 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CABO', valor: 7669.69 }, { quadros: ['PMPR', 'BMPR'], cargo: 'CABO', valor: 7053.57 },
            { quadros: ['PMPR', 'BMPR'], cargo: 'SOLDADO 1ª CLASSE', valor: 9303.07 }, { quadros: ['PMPR', 'BMPR'], cargo: 'SOLDADO 1ª CLASSE', valor: 8487.49 }, { quadros: ['PMPR', 'BMPR'], cargo: 'SOLDADO 1ª CLASSE', valor: 7970.89 }, { quadros: ['PMPR', 'BMPR'], cargo: 'SOLDADO 1ª CLASSE', valor: 7413.46 }, { quadros: ['PMPR', 'BMPR'], cargo: 'SOLDADO 1ª CLASSE', valor: 6856.06 },
            // POLÍCIA CIVIL (QPPC)
            { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 22003.31 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 20003.00 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 17393.92 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 15812.65 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 13750.13 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 12500.12 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 11363.75 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 10330.68 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 9391.53 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 8537.75 }, { quadros: ['QPPC'], cargo: 'AGENTE DE POLÍCIA JUDICIÁRIA / PAPILOSCOPISTA', valor: 8131.19 },
            { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 41845.48 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 39900.75 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 38064.40 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 36278.22 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 34592.22 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 32984.58 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 31451.65 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 29989.96 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 28596.20 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 27279.64 }, { quadros: ['QPPC'], cargo: 'DELEGADO DE POLÍCIA', valor: 26000.00 },
            // POLÍCIA CIENTÍFICA (QPPO)
            { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 16751.66 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 15464.00 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 13886.29 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 12836.23 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 11558.48 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 10699.30 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 9908.66 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 9180.78 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 8491.38 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 7883.75 }, { quadros: ['QPPO'], cargo: 'TÉCNICO DE PERÍCIA OFICIAL', valor: 7508.33 },
            { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 41845.48 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 39900.75 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 38064.40 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 36278.22 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 34592.22 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 32984.58 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 31451.65 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 29989.96 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 28596.20 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 27279.64 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 40H', valor: 26000.00 },
            { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 29291.84 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 27930.53 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 26645.08 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 25394.75 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 24214.55 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 23089.21 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 22016.16 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 20992.97 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 20017.34 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 19095.75 }, { quadros: ['QPPO'], cargo: 'PERITO OFICIAL CRIMINAL 20H', valor: 18200.00 },
            // POLÍCIA PENAL (QPPP)
            { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 22003.31 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 19740.12 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 17602.65 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 15465.19 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 13830.65 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 12573.32 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 11441.72 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 10310.12 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 9178.53 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 8549.86 }, { quadros: ['QPPP'], cargo: 'POLICIAL PENAL', valor: 7543.99 },
            // QPPE
            { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 16902.20 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 16174.37 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 15477.85 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 14811.34 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 14173.53 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 13563.20 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 12979.12 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 12420.22 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 11885.38 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 11373.57 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 10883.70 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 10415.12 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 9966.62 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 9537.43 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 9126.74 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 8733.71 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 8357.62 }, { quadros: ['QPPE'], cargo: 'AGENTE PROFISSIONAL', valor: 7997.72 },
            { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 8797.45 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 8450.95 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 8118.12 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 7798.37 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 7491.24 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 7196.19 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 6912.77 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 6640.52 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 6378.97 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 6127.74 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 5886.39 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 5654.55 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 5431.84 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 5217.91 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 5012.41 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 4814.99 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 4625.36 }, { quadros: ['QPPE'], cargo: 'AGENTE DE EXECUÇÃO', valor: 4443.18 },
            { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 6218.18 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 5866.21 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 5534.16 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 5220.90 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 4925.38 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 4646.59 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 4383.57 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 3913.91 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 3526.05 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 3256.17 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 3107.02 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 2964.72 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 2828.93 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 2699.36 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 2575.72 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 2457.76 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 2345.19 }, { quadros: ['QPPE'], cargo: 'AGENTE DE APOIO', valor: 2237.77 },
            // QFEB
            { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 8797.44 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 8341.82 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 7914.44 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 7508.96 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 7185.61 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 6876.19 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 6580.08 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 5875.08 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 5568.79 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 5406.59 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 5249.12 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 5096.23 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 4947.80 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 4803.69 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 4663.77 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 4527.94 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 4396.06 }, { quadros: ['QFEB'], cargo: 'AGENTE EDUCACIONAL II', valor: 4268.01 }
        ];

        const parseMoedaPr = (txt) => {
            if (!txt) return 0;
            return parseFloat(txt.trim().replace(/^R\$\s*/i, '').replace(/\./g, '').replace(',', '.')) || 0;
        };

        const buscarCargoPorVencimentoPr = (venc, quadro) => {
            if (!venc || venc <= 0) return '';
            const qNorm = (quadro || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

            let siglaQuadro = '';
            if (qNorm.includes('PMPR') || qNorm.includes('POLICIA MILITAR')) siglaQuadro = 'PMPR';
            else if (qNorm.includes('BMPR') || qNorm.includes('BOMBEIRO')) siglaQuadro = 'BMPR';
            else if (qNorm.includes('QPPC') || qNorm.includes('POLICIA CIVIL')) siglaQuadro = 'QPPC';
            else if (qNorm.includes('QPPO') || qNorm.includes('PERITO')) siglaQuadro = 'QPPO';
            else if (qNorm.includes('QPPP') || qNorm.includes('POLICIA PENAL')) siglaQuadro = 'QPPP';
            else if (qNorm.includes('QFEB') || qNorm.includes('EDUCACAO')) siglaQuadro = 'QFEB';
            else if (qNorm.includes('QPPE')) siglaQuadro = 'QPPE';

            // Filtra primeiro pelo quadro identificado; se não vier quadro, usa a tabela toda como fallback
            const candidatos = siglaQuadro
            ? TABELA_VENCIMENTOS_PR.filter(item => item.quadros.includes(siglaQuadro))
            : TABELA_VENCIMENTOS_PR;

            let melhor = null;
            let menorDiff = Infinity;
            for (const item of candidatos) {
                const diff = Math.abs(item.valor - venc);
                if (diff < menorDiff) {
                    menorDiff = diff;
                    melhor = item;
                }
            }
            return (menorDiff <= 10 && melhor) ? melhor.cargo : '';
        };

        try {
            const urlInicial = 'https://www.transparencia.pr.gov.br/pte/pessoal/servidores/poderexecutivo/remuneracao?windowId=582';
            const resGet = await gmFetch(urlInicial);
            const doc1 = new DOMParser().parseFromString(resGet.responseText, 'text/html');

            const form1 = doc1.querySelector('#formRemuneracoes');
            const actionUrl = form1
            ? new URL(form1.getAttribute('action'), 'https://www.transparencia.pr.gov.br').href
            : urlInicial;
            const viewState1 = doc1.querySelector('input[name="javax.faces.ViewState"]')?.value;
            if (!viewState1) return null;

            const paramsPesq = new URLSearchParams();
            paramsPesq.append('javax.faces.partial.ajax', 'true');
            paramsPesq.append('javax.faces.source', 'formRemuneracoes:buttonPesquisar');
            paramsPesq.append('javax.faces.partial.execute', 'formRemuneracoes');
            paramsPesq.append('javax.faces.partial.render', 'formRemuneracoes');
            paramsPesq.append('formRemuneracoes:buttonPesquisar', 'formRemuneracoes:buttonPesquisar');
            paramsPesq.append('formRemuneracoes', 'formRemuneracoes');
            paramsPesq.append('formRemuneracoes:filtroNome', nomeLimpo);
            paramsPesq.append('formRemuneracoes:filtroInstituicao_input', '');
            paramsPesq.append('formRemuneracoes:filtroInstituicao_editableInput', '');
            paramsPesq.append('formRemuneracoes:filtroCargo_input', '');
            paramsPesq.append('formRemuneracoes:filtroCargo_editableInput', '');
            paramsPesq.append('formRemuneracoes:filtroMunicipio_input', '');
            paramsPesq.append('formRemuneracoes:filtroMunicipio_editableInput', '');
            paramsPesq.append('formRemuneracoes:filtroQuadroFuncional_input', '');
            paramsPesq.append('formRemuneracoes:filtroQuadroFuncional_editableInput', '');
            paramsPesq.append('javax.faces.ViewState', viewState1);

            const resPesq = await gmFetch(actionUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Faces-Request': 'partial/ajax',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: paramsPesq.toString()
            });

            const xmlPesq = resPesq.responseText || '';
            const matchVs2 = xmlPesq.match(/<update id="[^"]*ViewState[^"]*"><!\[CDATA\[([^\]]+)\]\]>/);
            const viewState2 = matchVs2 ? matchVs2[1] : viewState1;

            const matchUpdateForm = xmlPesq.match(/<update id="formRemuneracoes"><!\[CDATA\[([\s\S]*?)\]\]><\/update>/);
            const htmlTabela = matchUpdateForm ? matchUpdateForm[1] : xmlPesq;
            const doc2 = new DOMParser().parseFromString(htmlTabela, 'text/html');

            const isLinhaSegurancaPublica = (textoLinha) => {
                const norm = (textoLinha || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                return (
                    norm.includes('SESP') ||
                    norm.includes('SEGURANCA PUBLICA') ||
                    norm.includes('PMPR') ||
                    norm.includes('BMPR') ||
                    norm.includes('QPPC') ||
                    norm.includes('QPPO') ||
                    norm.includes('QPPP') ||
                    norm.includes('POLICIA MILITAR') ||
                    norm.includes('BOMBEIRO MILITAR') ||
                    norm.includes('POLICIA CIVIL') ||
                    norm.includes('POLICIA PENAL') ||
                    norm.includes('POLICIA CIENTIFICA')
                );
            };

            let btnDetalhesId = null;
            const candidatosExatos = [];
            const linksNome = doc2.querySelectorAll('a.nome-servidor');

            for (const a of linksNome) {
                if (normalizarTexto(a.textContent) === normalizarTexto(nomeLimpo)) {
                    const trNome = a.closest('tr');
                    const trDados = trNome ? trNome.nextElementSibling : null;
                    const linkLupa = trDados ? trDados.querySelector('a[id$="btn-detalhes-remuneracao"]') : null;
                    if (linkLupa && linkLupa.id) {
                        candidatosExatos.push({
                            id: linkLupa.id,
                            ehSesp: isLinhaSegurancaPublica(trDados ? trDados.textContent : '')
                        });
                    }
                }
            }

            if (candidatosExatos.length > 0) {
                const escolhido = candidatosExatos.find(c => c.ehSesp) || candidatosExatos[0];
                btnDetalhesId = escolhido.id;
            }

            if (!btnDetalhesId) {
                const todasLupas = Array.from(doc2.querySelectorAll('a[id$="btn-detalhes-remuneracao"]'));
                const lupaSesp = todasLupas.find(l => isLinhaSegurancaPublica(l.closest('tr')?.textContent || ''));
                const lupaFallback = lupaSesp || todasLupas[0];
                if (lupaFallback) btnDetalhesId = lupaFallback.id;
            }
            if (!btnDetalhesId) return null;

            const paramsDet = new URLSearchParams();
            paramsDet.append('javax.faces.partial.ajax', 'true');
            paramsDet.append('javax.faces.source', btnDetalhesId);
            paramsDet.append('javax.faces.partial.execute', '@all');
            paramsDet.append(btnDetalhesId, btnDetalhesId);
            paramsDet.append('formRemuneracoes', 'formRemuneracoes');
            paramsDet.append('formRemuneracoes:filtroNome', nomeLimpo);
            paramsDet.append('javax.faces.ViewState', viewState2);

            const resDet = await gmFetch(actionUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Faces-Request': 'partial/ajax',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: paramsDet.toString()
            });

            let htmlDetalhe = resDet.responseText || '';
            const matchRedirect = htmlDetalhe.match(/<redirect url="([^"]+)"/);
            if (matchRedirect) {
                const redirectUrl = new URL(matchRedirect[1].replace(/&amp;/g, '&'), 'https://www.transparencia.pr.gov.br').href;
                const resPage = await gmFetch(redirectUrl);
                htmlDetalhe = resPage.responseText || '';
            }

            const doc3 = new DOMParser().parseFromString(htmlDetalhe, 'text/html');
            const tabelaRh = doc3.querySelector('[id$="dataTableRh"]');
            if (!tabelaRh) return null;

            const linhas = tabelaRh.querySelectorAll('tbody tr');
            let numLinhaForca = null;
            let dataInicio = '';
            let dataTermino = '';
            let quadroFuncional = '';
            let cargoDeclarado = '';
            let ehAposentado = false;

            const normUpper = (s) => (s || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

            for (const tr of linhas) {
                const textoOriginal = tr.textContent || '';
                const textoNorm = normUpper(textoOriginal);
                if (textoNorm.includes('APOSENTADO') || textoNorm.includes('INATIVO') || textoNorm.includes('REFORMADO')) {
                    ehAposentado = true;
                    const qApos = extrairQuadroFuncionalPortal(textoOriginal);
                    if (qApos) quadroFuncional = qApos;
                    const tds = tr.querySelectorAll('td');
                    if (tds.length >= 4) {
                        const cTxt = tds[3].textContent.trim();
                        if (cTxt && cTxt.length > 2 && cTxt !== '****') cargoDeclarado = cTxt;
                    }
                    break;
                }
            }

            for (const tr of linhas) {
                const textoOriginal = tr.textContent || '';
                const textoNorm = normUpper(textoOriginal);

                if (ehAposentado && (textoNorm.includes('APOSENTADO') || textoNorm.includes('GOVERNO DO ESTADO'))) continue;
                if (textoNorm.includes('FCE -') || textoNorm.includes('FCA -') || textoNorm.includes('DAS -')) continue;

                const qTemp = extrairQuadroFuncionalPortal(textoOriginal);
                if (!quadroFuncional && qTemp) quadroFuncional = qTemp;

                if (qTemp) {
                    const tdNum = tr.querySelector('td');
                    if (tdNum) {
                        const mNum = tdNum.textContent.trim().match(/^[0-9]+/);
                        if (mNum) numLinhaForca = mNum[0].padStart(2, '0');
                    }

                    const matchesDatas = textoOriginal.match(/([0-9]{2}\/[0-9]{2}\/[0-9]{4})/g);
                    if (matchesDatas && matchesDatas.length >= 1) {
                        dataInicio = matchesDatas[0];
                        if (matchesDatas.length >= 2) dataTermino = matchesDatas[1];
                    }

                    if (!ehAposentado && !cargoDeclarado) {
                        const tds = tr.querySelectorAll('td');
                        if (tds.length >= 4) {
                            const cTxt = tds[3].textContent.trim();
                            if (cTxt && cTxt.length > 2 && cTxt !== '****') cargoDeclarado = cTxt;
                        }
                    }

                    if (dataInicio) break;
                }
            }

            if (!dataInicio) {
                for (const tr of linhas) {
                    const textoOriginal = tr.textContent || '';
                    const textoNorm = normUpper(textoOriginal);
                    if (ehAposentado && (textoNorm.includes('APOSENTADO') || textoNorm.includes('GOVERNO DO ESTADO'))) continue;
                    if (textoNorm.includes('FCE -') || textoNorm.includes('FCA -') || textoNorm.includes('DAS -')) continue;

                    const matchesDatas = textoOriginal.match(/([0-9]{2}\/[0-9]{2}\/[0-9]{4})/g);
                    if (matchesDatas && matchesDatas.length >= 1) {
                        dataInicio = matchesDatas[0];
                        if (matchesDatas.length >= 2) dataTermino = matchesDatas[1];
                        const tds = tr.querySelectorAll('td');
                        if (!cargoDeclarado && tds.length >= 4) {
                            const cTxt = tds[3].textContent.trim();
                            if (cTxt && cTxt.length > 2 && cTxt !== '****') cargoDeclarado = cTxt;
                        }
                        break;
                    }
                }
            }

            if (!dataInicio) return null;

            // Cruza com a tabela financeira (doc3) para identificar o Posto/Cargo pelo vencimento base (igual ao painel Análise Funcional)
            let vencimentoBase = 0;
            const tabelaFin = doc3.querySelector('[id$="dataTableRhRemuneracao_data"]');
            if (tabelaFin) {
                for (const trFin of tabelaFin.querySelectorAll('tr')) {
                    const cols = trFin.querySelectorAll('td');
                    if (cols.length >= 3) {
                        const numFin = cols[0].textContent.trim().padStart(2, '0');
                        if (!numLinhaForca || numFin === numLinhaForca) {
                            vencimentoBase = parseMoedaPr(cols[2].textContent);
                            if (vencimentoBase > 0) break;
                        }
                    }
                }
            }

            const cargoPorVenc = buscarCargoPorVencimentoPr(vencimentoBase, quadroFuncional);
            let cargoFinal = cargoDeclarado;
            if (cargoPorVenc) {
                if (!ehAposentado || !cargoFinal || cargoFinal === 'Não identificado') {
                    cargoFinal = cargoPorVenc;
                }
            } else if (ehAposentado && !cargoFinal) {
                cargoFinal = 'APOSENTADO';
            }

            return {
                dataInicio,
                dataFim: dataTermino || null,
                ehAposentado,
                forca: quadroFuncional || '',
                cargo: cargoFinal || ''
            };
        } catch (e) {
            console.warn('Falha na consulta ao Portal da Transparência PR:', e);
            return null;
        }
    }

    // =========================================================================
    // EXTRAÇÃO DE DADOS DO PDF DO RELATÓRIO ESPECIALIZADO
    // =========================================================================
    async function extrairDadosPdfProtocolo(codArquivo, tituloLink) {
        if (typeof pdfjsLib === 'undefined') return null;

        try {
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
            const resp = await fetch(`/gsus-integrado/utilInfrasaude.do?action=emitirGerarArquivo&codArquivo=${codArquivo}`);
            if (!resp.ok) return null;

            const arrayBuffer = await resp.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            let textoCompleto = '';

            for (let p = 1; p <= pdf.numPages; p++) {
                const page = await pdf.getPage(p);
                const content = await page.getTextContent();
                let ultimoY = null;
                content.items.forEach(item => {
                    const y = item.transform ? Math.round(item.transform[5]) : null;
                    if (ultimoY !== null && y !== null && Math.abs(y - ultimoY) > 4) {
                        textoCompleto += '\n';
                    } else if (textoCompleto && !textoCompleto.endsWith(' ') && !textoCompleto.endsWith('\n')) {
                        textoCompleto += ' ';
                    }
                    textoCompleto += item.str;
                    ultimoY = y;
                });
                textoCompleto += '\n';
            }

            const matchNasc = textoCompleto.match(/Data de Nasc\.:\s*(\d{2}\/\d{2}\/\d{4})/i);
            const dataNascimento = matchNasc ? matchNasc[1] : null;

            const idxIni = textoCompleto.indexOf('DADOS DO PROTOCOLO DE ATENDIMENTO');
            let bloco = idxIni >= 0 ? textoCompleto.slice(idxIni + 33) : textoCompleto;
            const idxFim = bloco.search(/\n\s*(Procedimento:|Gerado por:|Assinado eletronicamente)/i);
            if (idxFim >= 0) bloco = bloco.slice(0, idxFim);

            const blocoLimpo = bloco.replace(/\s+/g, ' ').trim();

            const campos = {};
            const rotulosConhecidos = [
                'Tipo de Usuário',
                'Grau de Dependência',
                'Instituição do Titular do Dependente',
                'Posto / Graduação / Cargo',
                'Unidade',
                'Tempo de Serviço \\(Em anos\\)',
                'Idade',
                'Condição Funcional',
                'Tipo de Trabalho',
                'Tipo de Procura',
                'Encaminhamento',
                'Ofício Nº',
                'Filhos',
                'Fihos',
                'Forma',
                'Atendimento',
                'Modalidade',
                'Quantitativo de participantes do grupo',
                'Modalidade de Grupo',
                'Categoria de Atendimento',
                'Atendimento Originado por Algum tipo de Violência',
                'Tipo de Violência',
                'Tempo da Violência',
                'Observado ou Relatado comportamento Suicida',
                'Qual comportamento suicida',
                'Comportamento suicida',
                'Indicar a Época ou Tempo da Ideação Suicida',
                'Indicar a Época ou Tempo da Tentativa de Suicídio',
                'Indicar Quantidade de Tentativas',
                'Durante o Atendimento foi Necessário Procedimento de Desarmamento',
                'O Paciente faz Acompanhamento com Psiquiatra',
                'O Paciente foi Encaminhado para Ambulatório de Psiquiatria',
                'O Paciente foi Encaminhado para internamento Psiquiátrico'
            ];

            rotulosConhecidos.forEach(rot => {
                const regex = new RegExp(`(?:^|\\s|;)${rot}\\s*[:?]\\s*([^;]+?)(?=;|\\s+(?:${rotulosConhecidos.join('|')})\\s*[:?]|$)`, 'i');
                const m = blocoLimpo.match(regex);
                if (m && m[1]) {
                    let val = m[1].trim();
                    let textoComp = '';
                    const mComp = val.match(/^(.+?)\s*-\s*Texto comp\.?:\s*(.+)$/i);
                    if (mComp) {
                        val = mComp[1].trim();
                        textoComp = mComp[2].trim();
                    }
                    const chaveNorm = normalizarTexto(rot.replace(/\\/g, ''));
                    if (val && val !== '-' && val.toLowerCase() !== 'não informado') {
                        campos[chaveNorm] = { valor: val, textoComp };
                    }
                }
            });

            const tipoUsuario = (campos['tipo de usuario']?.valor || '').toLowerCase();
            const isDependente =
                  /dependente/i.test(tituloLink || '') ||
                  tipoUsuario.includes('dependente') ||
                  Boolean(campos['grau de dependencia']) ||
                  Boolean(campos['instituicao do titular do dependente']);

            return {
                codPaciente: String(win.codPacienteDTO || ''),
                dataNascimento,
                isDependente,
                campos
            };
        } catch (e) {
            console.warn('Erro ao ler PDF do protocolo:', e);
            return null;
        }
    }


    // =========================================================================
    // MOTOR DE CONSULTAS, AGENDAMENTO RÁPIDO E AÇÕES NO GSUS
    // =========================================================================
    async function buscarPaginaSemana({ idProfissional, dataInicial, dataFinal, indice = 1, totalRegistros = '' }) {
        const formData = new URLSearchParams();
        formData.append('posicaoInicial', '');
        formData.append('quantidadeEtiquetas', '');
        formData.append('ordenacao', '');
        formData.append('ordenacaoInversa', '');
        formData.append('indice', String(indice));
        formData.append('totalRegistros', totalRegistros ? String(totalRegistros) : '');
        formData.append('codEasUsuario', CONFIG.codEasUsuario);
        formData.append('acaoSentinela', 'pesquisarAgendamento');
        formData.append('codEasRegional', CONFIG.codEasRegional);
        formData.append('codEasSMS', CONFIG.codEasSMS);
        formData.append('codEasExecutante', CONFIG.codEasUsuario);
        formData.append('nomeEasExecutante', 'CAP JARDIM SOCIAL');
        formData.append('codUnidadeOrganizacional', CONFIG.codUnidadeOrg);
        formData.append('codOrigemAgenda', '40');
        formData.append('codTurno', ' ');
        formData.append('codTipoAgendamento', ' ');
        formData.append('codTipoAgenda', '');
        formData.append('codSituacaoAgendamento', ' ');
        formData.append('codPaciente', '');
        formData.append('nomePaciente', '');
        formData.append('codProcedimento', '');
        formData.append('nomeProcedimento', '');
        formData.append('idProfissional', idProfissional);
        formData.append('nomeProfissional', '');
        formData.append('codCbo', '');
        formData.append('descCbo', '');
        formData.append('uf', '');
        formData.append('codigoMunicipio', '');
        formData.append('dataInicialAgendamento', dataInicial);
        formData.append('dataFinalAgendamento', dataFinal);
        formData.append('btnConsultar', 'Pesquisar');

        const resp = await fetch('/gsus-integrado/pesquisarAgendamentoAmbulatorial.do?action=pesquisar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formData.toString()
        });

        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');

        let totalPaginas = 1;
        let totalReg = '';
        const pagTexto = doc.querySelector('#barra_paginacao')?.innerText || '';
        const matchPag = pagTexto.match(/Página\s+\d+\s+de\s+(\d+)\s*:\s*\(Total de\s+(\d+)/i);
        if (matchPag) {
            totalPaginas = parseInt(matchPag[1], 10);
            totalReg = matchPag[2];
        }

        const linhas = doc.querySelectorAll('#tabelaResultado tr.list_cor_sim, #tabelaResultado tr.list_cor_nao, #list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao');
        const registros = [];

        linhas.forEach(tr => {
            const tds = tr.querySelectorAll('td');
            if (tds.length < 11) return;

            const link = tds[0].querySelector('a')?.getAttribute('href') || '';
            const matchIds = link.match(/carregarInterfaceExibirAgendamentoComHorarioHistorico\('(\d+)',\s*'(\d+)'/);
            const dataHora = tds[3].textContent.trim();
            const [dataStr, horaStr] = dataHora.split(' ');

            const rawSit = tds[8].textContent.replace(/\s+/g, ' ').trim();
            const matchSit = rawSit.match(/^([^(]+)(?:\((.+)\))?/);
            const situacao = matchSit ? matchSit[1].trim() : rawSit;
            const motivo = matchSit && matchSit[2] ? matchSit[2].trim() : '';

            const profissional = (tds[10]?.textContent || '').replace(/\s+/g, ' ').trim();
            const local = (tds[11]?.textContent || '').replace(/\s+/g, ' ').trim();

            registros.push({
                codOfertaHorario: matchIds ? matchIds[1] : null,
                codAgendamento: matchIds ? matchIds[2] : null,
                prontuario: tds[1].textContent.trim(),
                nome: tds[2].textContent.trim(),
                data: dataStr || '',
                hora: horaStr || '--:--',
                dataHora,
                situacao,
                motivo,
                procedimento: tds[9].textContent.trim(),
                profissional,
                local
            });
        });

        return { registros, totalPaginas, totalReg };
    }

    async function buscarSemanaCompleta(idProfissional, dataInicial, dataFinal) {
        await fetch('/gsus-integrado/pesquisarAgendamentoAmbulatorial.do?action=iniciarProcesso&acaoSentinela=pesquisarAgendamento');
        const primeira = await buscarPaginaSemana({ idProfissional, dataInicial, dataFinal, indice: 1 });
        let todos = [...primeira.registros];

        if (primeira.totalPaginas > 1) {
            const promessas = [];
            for (let p = 2; p <= primeira.totalPaginas; p++) {
                promessas.push(buscarPaginaSemana({ idProfissional, dataInicial, dataFinal, indice: p, totalRegistros: primeira.totalReg }));
            }
            const demais = await Promise.all(promessas);
            demais.forEach(res => { todos = todos.concat(res.registros); });
        }
        return todos;
    }

    async function buscarAmostraProfissionaisDoMes(dataInicial, dataFinal) {
        await fetch('/gsus-integrado/pesquisarAgendamentoAmbulatorial.do?action=iniciarProcesso&acaoSentinela=pesquisarAgendamento');
        const primeira = await buscarPaginaSemana({ idProfissional: '', dataInicial, dataFinal, indice: 1 });
        let todos = [...primeira.registros];

        if (primeira.totalPaginas > 1) {
            const total = primeira.totalPaginas;
            const indicesSet = new Set([
                2,
                Math.max(2, Math.round(total * 0.2)),
                Math.max(2, Math.round(total * 0.4)),
                Math.max(2, Math.round(total * 0.6)),
                Math.max(2, Math.round(total * 0.8)),
                total
            ]);
            indicesSet.delete(1);

            const indicesOrdenados = [...indicesSet].sort((a, b) => a - b);
            for (const p of indicesOrdenados) {
                const res = await buscarPaginaSemana({
                    idProfissional: '',
                    dataInicial,
                    dataFinal,
                    indice: p,
                    totalRegistros: primeira.totalReg
                });
                todos = todos.concat(res.registros);
            }
        }
        return todos;
    }

    async function buscarPaginaOfertas({ idProfissional, dataInicial, dataFinal, indice = 1, totalRegistros = '', codSituacao = '600' }) {
        const formData = new URLSearchParams();
        formData.append('codEasUsuario', CONFIG.codEasUsuario);
        formData.append('codEasRegional', CONFIG.codEasRegional);
        formData.append('codEasSMS', CONFIG.codEasSMS);
        formData.append('codEasCadastro', CONFIG.codEasUsuario);
        formData.append('codUnidadeOrganizacional', CONFIG.codUnidadeOrg);
        formData.append('descricaoAgenda', '');
        formData.append('codProcedimento', '');
        formData.append('idProfissional', idProfissional !== undefined && idProfissional !== null ? idProfissional : CONFIG.idProfissional);
        formData.append('codSituacaoOfertaHorario', codSituacao);
        formData.append('municipioGestaoPlena', '');
        formData.append('codTipoAgenda', '10');
        formData.append('codTipoHorario', '');
        formData.append('dataInicial', dataInicial);
        formData.append('dataFinal', dataFinal);
        formData.append('indice', String(indice));
        if (totalRegistros) formData.append('totalRegistros', String(totalRegistros));

        const resp = await fetch('/gsus-integrado/gerenciarOfertaAgendaAmbulatorial.do?action=pesquisar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formData.toString()
        });

        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');

        let totalPaginas = 1;
        let totalReg = '';
        const pagTexto = doc.querySelector('#barra_paginacao')?.innerText || '';
        const matchPag = pagTexto.match(/Página\s+\d+\s+de\s+(\d+)\s*:\s*\(Total de\s+(\d+)/i);
        if (matchPag) {
            totalPaginas = parseInt(matchPag[1], 10);
            totalReg = matchPag[2];
        }

        const linhas = doc.querySelectorAll('#tabelaResultado tr.list_cor_sim, #tabelaResultado tr.list_cor_nao, #list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao');
        const ofertas = [];

        linhas.forEach(tr => {
            const tds = tr.querySelectorAll('td');
            if (tds.length < 12) return;

            const codOfertaHorario = tds[1]?.textContent.trim();
            const situacao = tds[3]?.textContent.trim();
            const data = tds[6]?.textContent.trim();
            const horario = tds[7]?.textContent.trim();
            const horaInicio = horario.split(' ')[0] || horario;

            let profissional = '';
            for (let c = tds.length - 1; c >= 8; c--) {
                const txt = (tds[c]?.textContent || '').replace(/\s+/g, ' ').trim();
                if (txt && !/^\d/.test(txt) && !/AMBULAT[ÓO]RIO|CAP\s+JARDIM|LIVRE|BLOQUEADO|OCUPADO|LOCAL/i.test(txt) && /[A-ZÀ-Ú]{3,}/i.test(txt)) {
                    profissional = txt.toUpperCase();
                    break;
                }
            }

            if (codOfertaHorario && data) {
                ofertas.push({ codOfertaHorario, situacao, data, horario, horaInicio, profissional });
            }
        });

        return { ofertas, totalPaginas, totalReg };
    }

    async function buscarOfertasDaSemana(idProfissional, dataInicial, dataFinal, maxPaginas = 20) {
        await fetch('/gsus-integrado/gerenciarOfertaAgendaAmbulatorial.do?action=iniciarProcesso');
        const primeira = await buscarPaginaOfertas({ idProfissional, dataInicial, dataFinal, indice: 1, codSituacao: '600' });
        let todas = [...primeira.ofertas];

        if (primeira.totalPaginas > 1) {
            const maxPag = Math.min(primeira.totalPaginas, maxPaginas);
            const promessas = [];
            for (let p = 2; p <= maxPag; p++) {
                promessas.push(buscarPaginaOfertas({ idProfissional, dataInicial, dataFinal, indice: p, totalRegistros: primeira.totalReg, codSituacao: '600' }));
            }
            const demais = await Promise.all(promessas);
            demais.forEach(res => { todas = todas.concat(res.ofertas); });
        }
        return todas;
    }

    const mapaIdsProfissionaisCache = new Map([
        [normalizarTexto(CONFIG.nomeProfissionalPadrao), CONFIG.idProfissional]
    ]);

    function mesmoProfissionalGSUS(nomeA, nomeB) {
        const na = normalizarTexto(nomeA);
        const nb = normalizarTexto(nomeB);
        if (!na || !nb) return false;
        if (na === nb) return true;

        const prep = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);
        const tokA = na.split(' ').filter(p => p.length > 1 && !prep.has(p));
        const tokB = nb.split(' ').filter(p => p.length > 1 && !prep.has(p));
        if (tokA.length === 0 || tokB.length === 0) return false;

        // Exige mesmo primeiro nome
        if (tokA[0] !== tokB[0]) return false;
        if (tokA.length === 1 || tokB.length === 1) return true;

        // Se todos os nomes de um estão contidos no outro (ex.: login sem sobrenome de casada ou sem nome do meio)
        const menor = tokA.length <= tokB.length ? tokA : tokB;
        const maiorSet = new Set(tokA.length <= tokB.length ? tokB : tokA);
        if (menor.every(t => maiorSet.has(t))) return true;

        // Se têm pelo menos 3 palavras e batem primeiro + segundo + último (ou >= 2 sobrenomes em comum)
        const comuns = tokA.slice(1).filter(t => tokB.includes(t));
        return comuns.length >= 2 || (comuns.length >= 1 && tokA[tokA.length - 1] === tokB[tokB.length - 1]);
    }

    async function buscarIdProfissionalPorNome(nomeProf) {
        const alvoNorm = normalizarTexto(nomeProf);
        if (!alvoNorm) return null;
        if (mapaIdsProfissionaisCache.has(alvoNorm)) {
            return mapaIdsProfissionaisCache.get(alvoNorm);
        }

        // 1º: Lê o select oficial da tela de Ofertas da própria unidade (fonte mais confiável e rápida)
        try {
            const resp = await fetch('/gsus-integrado/gerenciarOfertaAgendaAmbulatorial.do?action=iniciarProcesso');
            const html = await resp.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const selProf = doc.querySelector('select[name="idProfissional"]');
            if (selProf) {
                let idMatchFlex = null;
                for (let i = 0; i < selProf.options.length; i++) {
                    const o = selProf.options[i];
                    const txtOpt = (o.textContent || '').trim();
                    const n = normalizarTexto(txtOpt);
                    if (n && o.value) {
                        mapaIdsProfissionaisCache.set(n, o.value);
                        if (!idMatchFlex && mesmoProfissionalGSUS(alvoNorm, n)) {
                            idMatchFlex = o.value;
                        }
                    }
                }
                if (mapaIdsProfissionaisCache.has(alvoNorm)) {
                    return mapaIdsProfissionaisCache.get(alvoNorm);
                }
                if (idMatchFlex) {
                    mapaIdsProfissionaisCache.set(alvoNorm, idMatchFlex);
                    return idMatchFlex;
                }
            }
        } catch (e) {}

        // 2º: Fallback em Manter Profissional de Saúde (busca pelo 1º + 2º nome caso o nome completo difira)
        try {
            const partesBusca = nomeProf.trim().toUpperCase().split(/\s+/);
            const tentativasNome = [nomeProf.trim().toUpperCase()];
            if (partesBusca.length >= 2) tentativasNome.push(`${partesBusca[0]} ${partesBusca[1]}`);

            for (const termoProf of tentativasNome) {
                const formData = new URLSearchParams();
                formData.append('numCpf', '');
                formData.append('numCns', '');
                formData.append('nomeProfissional', termoProf);
                formData.append('codOrgaoEmissorCargaHoraria', '');
                formData.append('siglaUfCargaHoraria', '');
                formData.append('numRegistroClasse', '');
                formData.append('codEas', CONFIG.codEasUsuario);
                formData.append('statusRegistro', 'A');
                formData.append('codCbo', '');
                formData.append('ordenacao', 'nomeProfissional');

                const resp = await fetch('/gsus-integrado/manterProfissionalSaude.do?action=pesquisar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                    body: formData.toString()
                });
                const html = await resp.text();
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const linhas = Array.from(doc.querySelectorAll('#tabelaResultado tr.list_cor_sim, #tabelaResultado tr.list_cor_nao, #list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao'));
                const tr = linhas.find(l => mesmoProfissionalGSUS(nomeProf, l.querySelector('div[id$="_nomeProfissional"]')?.textContent || l.textContent)) || linhas[0];
                if (tr) {
                    const divNome = tr.querySelector('div[id$="_nomeProfissional"]');
                    const idPorDiv = divNome ? divNome.id.replace(/_nomeProfissional$/, '') : '';
                    const mId = tr.innerHTML.match(/idProfissional(?:Saude)?[='":\s]+(\d+)/i) || tr.innerHTML.match(/\('(\d+)'/);
                    const idFinal = (/^\d+$/.test(idPorDiv) ? idPorDiv : (mId && mId[1] ? mId[1] : ''));
                    if (idFinal) {
                        mapaIdsProfissionaisCache.set(alvoNorm, idFinal);
                        return idFinal;
                    }
                }
            }
        } catch (e) {}

        return null;
    }

    function extrairMotivoBloqueioDeTexto_(texto) {
        const limpo = String(texto || '').replace(/\s+/g, ' ').trim();
        if (!limpo) return '';

        const norm = normalizarTexto(limpo);
        if (typeof MOTIVOS_BLOQUEIO !== 'undefined' && Array.isArray(MOTIVOS_BLOQUEIO)) {
            for (const m of MOTIVOS_BLOQUEIO) {
                const mNorm = normalizarTexto(m.text);
                if (mNorm && norm.includes(mNorm)) {
                    return m.text;
                }
            }
        }
        return '';
    }

    async function buscarPaginaBloqueios({ dataInicial, dataFinal, indice = 1, totalRegistros = '' }) {
        const formData = new URLSearchParams();
        formData.append('codEasRegional', CONFIG.codEasRegional);
        formData.append('codEasSMS', CONFIG.codEasSMS);
        formData.append('codEasExecutante', CONFIG.codEasUsuario);
        formData.append('codTipoBloqueioAmbulatorial', '');
        formData.append('codMotivoAcao', '');
        formData.append('codUnidadeOrganizacional', '');
        formData.append('idProfissional', '');
        formData.append('codProcedimento', '');
        formData.append('dataInicial', dataInicial);
        formData.append('dataFinal', dataFinal);
        formData.append('codBloqueioAtivo', '');
        formData.append('codTipoEasRegistro', '');
        formData.append('indice', String(indice));
        if (totalRegistros) formData.append('totalRegistros', String(totalRegistros));

        const resp = await fetch('/gsus-integrado/pesquisarBloqueioAmbulatorial.do?action=pesquisar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formData.toString()
        });

        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');

        let totalPaginas = 1;
        let totalReg = '';
        const pagTexto = doc.querySelector('#barra_paginacao')?.innerText || doc.body?.innerText || '';
        const matchPag = pagTexto.match(/P[áa]gina\s+\d+\s+de\s+(\d+)\s*:\s*\(Total de\s+(\d+)/i);
        if (matchPag) {
            totalPaginas = parseInt(matchPag[1], 10);
            totalReg = matchPag[2];
        }

        const linhas = doc.querySelectorAll(
            '#tabelaResultado tr.list_cor_sim, #tabelaResultado tr.list_cor_nao, ' +
            '#list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao, ' +
            'table tr'
        );
        const itens = [];

        linhas.forEach(tr => {
            const tds = Array.from(tr.querySelectorAll('td')).map(td => (td.textContent || '').replace(/\s+/g, ' ').trim());
            if (tds.length < 3) return;

            const textoLinha = tds.join(' | ');
            const mDataHora = textoLinha.match(/(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2})/);
            const chaveDtHora = mDataHora ? `${mDataHora[1]} ${mDataHora[2]}` : '';
            if (!chaveDtHora) return;

            const matchCod = textoLinha.match(/\((\d+)\)/);
            let motivo = extrairMotivoBloqueioDeTexto_(textoLinha);

            if (!motivo) {
                for (let idx = tds.length - 1; idx >= 0; idx--) {
                    const cel = tds[idx];
                    if (!cel) continue;
                    const celNorm = normalizarTexto(cel);
                    if (/^\d{2}\/\d{2}\/\d{4}/.test(cel)) continue;
                    if (/^\d{2}:\d{2}/.test(cel)) continue;
                    if (/^(ativo|inativo|bloqueado|sim|nao|excluir|alterar)$/i.test(celNorm)) continue;
                    motivo = cel;
                    break;
                }
            }

            let prof = '';
            for (const colTxt of tds) {
                const colNorm = normalizarTexto(colTxt);
                if (/^[A-ZÀ-Ú]{2,}(?:\s+[A-ZÀ-Ú]{2,}){1,5}$/.test(colTxt) &&
                    !/bloqueado|ativo|inativo|motivo|ferias|licenca|administrativ/.test(colNorm)) {
                    prof = colTxt.toUpperCase();
                    break;
                }
            }

            if (motivo) {
                itens.push({
                    codOfertaHorario: matchCod ? matchCod[1] : null,
                    chaveDtHora,
                    profissional: prof,
                    motivo
                });
            }
        });

        return { itens, totalPaginas, totalReg };
    }

    function lerCacheLocalBloqueios_() {
        try {
            return JSON.parse(localStorage.getItem('gsus_motivos_bloqueio_salvos') || '{}');
        } catch (e) {
            return {};
        }
    }

    function salvarCacheLocalBloqueios_(dataStr, horaStr, motivoTexto, codOferta = '') {
        if (!motivoTexto) return;
        const hora5 = String(horaStr || '').slice(0, 5);
        const atual = lerCacheLocalBloqueios_();
        if (dataStr && hora5) atual[`DT_${dataStr} ${hora5}`] = motivoTexto;
        if (codOferta) atual[`COD_${codOferta}`] = motivoTexto;
        try {
            localStorage.setItem('gsus_motivos_bloqueio_salvos', JSON.stringify(atual));
        } catch (e) {}
    }

    function obterMotivoDetalhadoBloqueio_(of) {
        if (!of) return '';
        const cod = String(of.codOfertaHorario || '').trim();
        const dataStr = String(of.data || '').trim();
        const hora5 = String(of.horaInicio || '').slice(0, 5).trim();

        const doMapa =
              (cod && motivosBloqueioCache?.get?.(cod)) ||
              (dataStr && hora5 && motivosBloqueioCache?.get?.(`DT_${dataStr} ${hora5}`)) ||
              (dataStr && hora5 && motivosBloqueioCache?.get?.(`DT_ANY_${dataStr} ${hora5}`)) ||
              '';

        if (doMapa && String(doMapa).trim()) {
            return String(doMapa).trim();
        }

        const localSalvos = lerCacheLocalBloqueios_();
        const doLocal =
              (cod && localSalvos[`COD_${cod}`]) ||
              (dataStr && hora5 && localSalvos[`DT_${dataStr} ${hora5}`]) ||
              '';

        return String(doLocal || '').trim();
    }

    async function buscarMapaMotivosBloqueio(dataInicial, dataFinal, nomeProfFiltro) {
        const mapa = new Map();

        const localSalvos = lerCacheLocalBloqueios_();
        Object.entries(localSalvos).forEach(([chave, val]) => {
            if (!val) return;
            if (chave.startsWith('COD_')) mapa.set(chave.slice(4), val);
            else if (chave.startsWith('DT_')) {
                mapa.set(chave, val);
                mapa.set(`DT_ANY_${chave.slice(3)}`, val);
            }
        });

        try {
            await fetch('/gsus-integrado/pesquisarBloqueioAmbulatorial.do?action=iniciarProcesso').catch(() => {});
            const primeira = await buscarPaginaBloqueios({ dataInicial, dataFinal, indice: 1 });
            let todos = Array.isArray(primeira?.itens) ? [...primeira.itens] : [];

            if (primeira && primeira.totalPaginas > 1) {
                const maxPag = Math.min(primeira.totalPaginas, 15);
                const promessas = [];
                for (let p = 2; p <= maxPag; p++) {
                    promessas.push(
                        buscarPaginaBloqueios({ dataInicial, dataFinal, indice: p, totalRegistros: primeira.totalReg })
                        .catch(() => ({ itens: [] }))
                    );
                }
                const demais = await Promise.all(promessas);
                demais.forEach(res => {
                    if (Array.isArray(res?.itens)) todos = todos.concat(res.itens);
                });
            }

            const profAlvo = normalizarTexto(nomeProfFiltro || '');
            todos.forEach(b => {
                if (!b || !b.motivo) return;
                if (b.codOfertaHorario) {
                    mapa.set(String(b.codOfertaHorario), b.motivo);
                }
                if (b.chaveDtHora) {
                    const profLinhaNorm = normalizarTexto(b.profissional || '');
                    const bateProf = !profAlvo || !profLinhaNorm || profLinhaNorm.includes(profAlvo) || profAlvo.includes(profLinhaNorm);
                    if (bateProf) {
                        mapa.set(`DT_${b.chaveDtHora}`, b.motivo);
                    }
                    mapa.set(`DT_ANY_${b.chaveDtHora}`, b.motivo);
                }
            });
        } catch (e) {
            console.warn('Aviso ao buscar motivos de bloqueio:', e);
        }
        return mapa;
    }

    async function desbloquearHorarioNoGSUS(codOfertaHorario, motivoTexto = 'Transferir paciente') {
        const formData = new URLSearchParams();
        formData.append('codOfertaHorarioCsv', codOfertaHorario);
        formData.append('codMotivo', '100');
        formData.append('descricaoMotivo', motivoTexto);

        const resp = await fetch('/gsus-integrado/gerenciarOfertaAgendaAmbulatorial.do?action=salvarDesbloqueioHorarios', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formData.toString()
        });

        const txt = await resp.text();
        const temErro = txt.includes('icon_msg_erro.png') || txt.includes('icon_msg_aviso.png') || resp.status >= 400;
        return { ok: !temErro, texto: txt };
    }

    // =========================================================================
    // BUSCA DE PACIENTE (VIA cadastrarPacienteLupa.do?action=pesquisar) E AGENDAMENTO
    // =========================================================================
    async function pesquisarPacientesNoSistemaGSUS({ nome = '', cpf = '', cns = '', nomeMae = '', prontuario = '' }) {
        const prontDig = String(prontuario || '').replace(/\D/g, '');
        const cpfFmt = formatarCpfMascara(cpf);
        const cnsFmt = formatarCnsMascara(cns);

        const paramsAbertura = new URLSearchParams({
            idCampoCod: 'codPaciente',
            idCampoNome: 'nomePaciente',
            desabilitarCamposPesquisa: 'false',
            permiteSelecionar: 'true',
            permiteSelecionarInativos: 'true',
            tipoCadastroPermiteSelecionar: 'C-P',
            permiteEdicao: 'true',
            permiteSelecionarOutroEstado: 'false',
            nomeFuncaoOnChangeCod: 'limparAvisosAgendamento',
            limpaMensagens: 'true',
            codPacienteParametro: ''
        });
        await fetch(`/gsus-integrado/cadastrarPacienteLupa.do?action=carregarModalCadastrarPacienteLupa&${paramsAbertura.toString()}`);

        const montarBodyBusca = (indicePag = '', totalRegs = '') => {
            const fd = new URLSearchParams();
            fd.append('idCampoCod', 'codPaciente');
            fd.append('idCampoNome', 'nomePaciente');
            fd.append('idCampoSexo', '');
            fd.append('idCampoDataNascimento', '');
            fd.append('ordenacao', '');
            fd.append('ordenacaoInversa', '');
            fd.append('indice', indicePag ? String(indicePag) : '');
            fd.append('totalRegistros', totalRegs ? String(totalRegs) : '');
            fd.append('buscarInativos', '');
            fd.append('desabilitarCamposPesquisa', 'false');
            fd.append('permiteSelecionar', 'true');
            fd.append('permiteSelecionarInativos', 'true');
            fd.append('tipoCadastroPermiteSelecionar', 'C-P');
            fd.append('codEasFiltro', '');
            fd.append('permiteEdicao', 'true');
            fd.append('codEasMunicipiosSelecionar', '');
            fd.append('permiteSelecionarOutroEstado', 'false');
            fd.append('nomeFuncaoOnChangeCod', 'limparAvisosAgendamento');
            fd.append('statusPaciente', '');
            fd.append('cpfPesquisa', cpfFmt);
            fd.append('codPacienteModalPesquisa', prontDig);
            fd.append('cnsPesquisa', cnsFmt);
            fd.append('nomePacienteModalPesquisa', (nome || '').trim().toUpperCase());
            fd.append('dataNascimentoPesquisa', '');
            fd.append('nomeMaePacientePesquisa', (nomeMae || '').trim().toUpperCase());
            fd.append('numeroArquivoPesquisa', '');
            fd.append('rgNumeroPesquisa', '');
            fd.append('rgComplementoPesquisa', '');
            fd.append('siglaUfRgPesquisa', '');
            fd.append('sexoPesquisa', '');
            fd.append('siglaUfResidenciaPesquisa', '');
            fd.append('codMunicipioResidenciaPesquisa', '');
            return fd.toString();
        };

        const consultarPaginaHtml = async (indicePag = '', totalRegs = '') => {
            const resp = await fetch('/gsus-integrado/cadastrarPacienteLupa.do?action=pesquisar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: montarBodyBusca(indicePag, totalRegs)
            });
            const buf = await resp.arrayBuffer();
            const ct = resp.headers.get('content-type') || '';
            const charset = /utf-8/i.test(ct) ? 'utf-8' : 'iso-8859-1';
            const html = new TextDecoder(charset).decode(buf);
            return new DOMParser().parseFromString(html, 'text/html');
        };

        const extrairLinhasDoc = (doc) => {
            const itens = [];
            doc.querySelectorAll('#tabelaResultado tr.list_cor_sim, #tabelaResultado tr.list_cor_nao, #list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao').forEach(tr => {
                const tds = tr.querySelectorAll('td');
                if (tds.length < 7) return;
                const linkSel = tds[0].querySelector('a')?.getAttribute('href') || '';
                const mSel = linkSel.match(/selecionarPacienteLupa\(\s*(\d+)\s*,\s*'([^']*)'/);
                const pront = mSel ? mSel[1] : tds[2]?.textContent.replace(/\D/g, '').trim();
                const nomePac = mSel ? mSel[2] : tds[3]?.textContent.trim();
                const status = tds[1]?.textContent.trim() || '';
                const mae = tds[4]?.textContent.trim() || '';
                const nasc = tds[5]?.textContent.trim() || '';
                const mun = tds[6]?.textContent.trim() || '';

                if (pront && nomePac) {
                    itens.push({ prontuario: pront, nome: nomePac, status, mae, nasc, municipio: mun });
                }
            });
            return itens;
        };

        const extrairPaginacaoDoc = (doc) => {
            const textoPag = doc.querySelector('#barra_paginacao')?.textContent || '';
            const mPag = textoPag.match(/P[áa]gina\s+(\d+)\s+de\s+(\d+)/i);
            const mTot = textoPag.match(/Total\s+de\s+(\d+)\s+registros/i);
            return {
                paginaAtual: mPag ? parseInt(mPag[1], 10) : 1,
                totalPaginas: mPag ? parseInt(mPag[2], 10) : 1,
                totalRegistros: mTot ? parseInt(mTot[1], 10) : 0
            };
        };

        const docInicial = await consultarPaginaHtml('', '');
        const pagInfo = extrairPaginacaoDoc(docInicial);

        const resultados = [];
        const vistosPront = new Set();
        const adicionarItens = (lista) => {
            for (const item of lista) {
                if (!vistosPront.has(item.prontuario)) {
                    vistosPront.add(item.prontuario);
                    resultados.push(item);
                }
            }
        };

        adicionarItens(extrairLinhasDoc(docInicial));

        // Limite de segurança para nomes muito genéricos (ex.: "MARIA" ou "JOAO" com milhares de páginas)
        const maxPaginasBusca = Math.min(pagInfo.totalPaginas, 15);
        for (let pag = pagInfo.paginaAtual + 1; pag <= maxPaginasBusca; pag++) {
            const docProx = await consultarPaginaHtml(pag, pagInfo.totalRegistros);
            const linhasProx = extrairLinhasDoc(docProx);
            if (!linhasProx.length) break;
            adicionarItens(linhasProx);
        }

        return resultados;
    }

    async function obterNomePacientePorProntuarioGSUS(codPaciente) {
        const prontLimpo = String(codPaciente || '').replace(/\D/g, '');
        if (!prontLimpo) return null;

        const lista = await pesquisarPacientesNoSistemaGSUS({ prontuario: prontLimpo });
        const exato = lista.find(p => String(p.prontuario) === prontLimpo) || lista[0];
        return exato ? exato.nome : null;
    }

    async function agendarPacienteNoGSUS(oferta, codPaciente, observacao = '') {
        const prontLimpo = String(codPaciente || '').replace(/\D/g, '');
        if (!prontLimpo || !oferta?.codOfertaHorario) {
            throw new Error('Prontuário ou horário de oferta inválido.');
        }

        if ((oferta.situacao || '').toLowerCase().includes('bloqueado')) {
            const resDesbloq = await desbloquearHorarioNoGSUS(oferta.codOfertaHorario, 'Agendar paciente');
            if (!resDesbloq.ok) {
                const doc = new DOMParser().parseFromString(resDesbloq.texto, 'text/html');
                const msg = doc.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || 'Não foi possível desbloquear o horário.';
                throw new Error(msg);
            }
        }

        await fetch(
            `/gsus-integrado/agendarProcedimentoAmbulatorial.do?action=carregarInterfaceIncluir` +
            `&codOfertaHorario=${oferta.codOfertaHorario}&funcionalidadeOrigem=agendarProcedimento`
        );

        const fd = new URLSearchParams();
        fd.append('tituloForm', 'Agendar Procedimento');
        fd.append('funcaoBotaoVoltar', '');
        fd.append('parametrosRetorno', '');
        fd.append('urlRetorno', '');
        fd.append('codEasUsuario', CONFIG.codEasUsuario);
        fd.append('dataInicialSemanaAtual', oferta.data);
        fd.append('funcionalidadeOrigem', 'agendarProcedimento');
        fd.append('codOfertaHorarioAtual', '');
        fd.append('codAgendamentoCsvAtual', '');
        fd.append('codSolicitacaoRegulacaoAmbulatorial', '');
        fd.append('codRequisicaoCentroDiagnosticoCsv', '');
        fd.append('codPacienteOrigem', '');
        fd.append('codPaciente', prontLimpo);
        fd.append('observacao', observacao || '');

        const url = `/gsus-integrado/agendarProcedimentoAmbulatorial.do?action=agendarProcedimento&codOfertaHorario=${oferta.codOfertaHorario}`;

        const enviarPost = async () => {
            const resp = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: fd.toString()
            });
            const txt = await resp.text();
            return {
                status: resp.status,
                txt,
                avisoHeader: limparHTML(resp.headers.get('avisoAgendamento')),
                avisoConfirmHeader: limparHTML(resp.headers.get('avisoAgendamentoConfirmar'))
            };
        };

        let res = await enviarPost();
        if (res.avisoHeader || res.avisoConfirmHeader) {
            res = await enviarPost();
        }

        if (res.status >= 400 || res.txt.includes('icon_msg_erro.png') || res.txt.includes('icon_msg_aviso.png')) {
            const doc = new DOMParser().parseFromString(res.txt, 'text/html');
            const msgHtml = doc.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || '';
            const detalhes = [res.avisoHeader, res.avisoConfirmHeader, msgHtml].filter(Boolean).join('\n\n');
            throw new Error(detalhes || 'O GSUS retornou um aviso ao tentar agendar.');
        }

        return true;
    }

    async function bloquearHorarioNoGSUS(codOfertaHorarioCsv, codMotivo, descricaoMotivo) {
        const formData = new URLSearchParams();
        formData.append('codOfertaHorarioCsv', codOfertaHorarioCsv);
        formData.append('codMotivo', codMotivo);
        formData.append('descricaoMotivo', descricaoMotivo || '');

        const resp = await fetch('/gsus-integrado/gerenciarOfertaAgendaAmbulatorial.do?action=salvarBloqueioHorarios', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formData.toString()
        });

        const txt = await resp.text();
        const temErro = txt.includes('icon_msg_erro.png') || txt.includes('icon_msg_aviso.png') || resp.status >= 400;
        if (temErro) {
            const doc = new DOMParser().parseFromString(txt, 'text/html');
            const msg = doc.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || 'Não foi possível bloquear o horário.';
            return { ok: false, msg };
        }
        return { ok: true };
    }

    async function cancelarAdmissaoNoGSUS(codAgendamento, codMotivoCancelamento = '200', descricaoJustificativa = '') {
        if (!codAgendamento) {
            throw new Error('Código do agendamento não identificado para cancelar a admissão.');
        }

        await fetch(
            `/gsus-integrado/cancelarAdmissaoAmbulatorial.do?action=carregarInterfaceCancelarAdmissao` +
            `&codOfertaHorario=&codAgendamento=${codAgendamento}`
        );

        const formData = new URLSearchParams();
        formData.append('codAgendamento', String(codAgendamento));
        formData.append('codMotivoCancelamento', String(codMotivoCancelamento || '200'));
        formData.append('descricaoJustificativaCancelamento', descricaoJustificativa || '');

        const resp = await fetch('/gsus-integrado/cancelarAdmissaoAmbulatorial.do?action=cancelarAdmissao', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formData.toString()
        });

        const txt = await resp.text();
        if (resp.status >= 400 || txt.includes('icon_msg_erro.png') || txt.includes('icon_msg_aviso.png')) {
            const doc = new DOMParser().parseFromString(txt, 'text/html');
            const msg = doc.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || 'O GSUS retornou um aviso ao tentar cancelar a admissão.';
            throw new Error(msg);
        }
        return true;
    }

    // =========================================================================
    // LANÇAR FALTA / NÃO REALIZADO EM SEGUNDO PLANO (COM ESTORNO DE ADMISSÃO)
    // =========================================================================
    async function lancarFaltaNaoRealizadoNoGSUS(ag, codMotivoNaoRealizado) {
        const codAg = String(ag.codAgendamento || '').trim();
        const prontLimpo = String(ag.prontuario || '').replace(/\D/g, '');
        if (!codAg || !prontLimpo) {
            throw new Error('Código do agendamento ou prontuário não encontrado.');
        }

        if (isPresencaConfirmada(ag)) {
            await cancelarAdmissaoNoGSUS(codAg, '230', 'Estorno automático para registro de não atendimento');
        }

        await fetch('/gsus-integrado/confirmarProcedimentoRealizado.do?action=iniciarProcesso&acaoSentinela=confirmarProcedimento');

        const formPesq = new URLSearchParams();
        formPesq.append('ordenacao', '');
        formPesq.append('ordenacaoInversa', '');
        formPesq.append('indice', '1');
        formPesq.append('totalRegistros', '');
        formPesq.append('codEasUsuario', CONFIG.codEasUsuario);
        formPesq.append('codEasRegional', CONFIG.codEasRegional);
        formPesq.append('codEasSMS', CONFIG.codEasSMS);
        formPesq.append('codEasExecutante', CONFIG.codEasUsuario);
        formPesq.append('nomeFantasiaEasExecutante', 'CAP JARDIM SOCIAL');
        formPesq.append('codPaciente', prontLimpo);
        formPesq.append('nomePaciente', ag.nome || '');
        formPesq.append('codProcedimento', '');
        formPesq.append('nomeProcedimento', '');
        formPesq.append('codSolicitacaoRegulacaoAmbulatorial', '');
        formPesq.append('tipoSolicitacao', '');
        formPesq.append('codSituacaoAgendamento', '');
        formPesq.append('dataAgendamentoInicial', ag.data);
        formPesq.append('dataAgendamentoFinal', ag.data);

        const respPesq = await fetch('/gsus-integrado/confirmarProcedimentoRealizado.do?action=pesquisar&acaoSentinela=confirmarProcedimento', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formPesq.toString()
        });
        const htmlPesq = await respPesq.text();

        const matchConfirmar = htmlPesq.match(new RegExp(`carregarInterfaceConfirmar\\(\\s*${codAg}\\s*,\\s*(\\d+)\\s*,\\s*([^)]+)\\)`));
        if (!matchConfirmar) {
            const docErr = new DOMParser().parseFromString(htmlPesq, 'text/html');
            const msgErr = docErr.querySelector('.msg_erro, .msg_aviso')?.innerText.trim();
            throw new Error(msgErr || `Agendamento ${codAg} não encontrado na tela de Confirmar Procedimento Realizado.`);
        }

        const codSolicitacaoRaw = (matchConfirmar[2] || '').replace(/['"\s]/g, '');
        const paramSolicitacao = (codSolicitacaoRaw && codSolicitacaoRaw !== 'null') ? `&codSolicitacao=${codSolicitacaoRaw}` : '';

        const urlPermitido = `/gsus-integrado/confirmarProcedimentoRealizado.do?action=permitidoRealizarAcao&acao=confirmar&codAgendamento=${codAg}&codPaciente=${prontLimpo}${paramSolicitacao}`;
        const respPerm = await fetch(urlPermitido, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formPesq.toString()
        });
        const txtPerm = await respPerm.text();
        if (respPerm.status >= 400 || txtPerm.includes('icon_msg_erro.png') || txtPerm.includes('icon_msg_aviso.png')) {
            const docPerm = new DOMParser().parseFromString(txtPerm, 'text/html');
            const msgPerm = docPerm.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || 'O GSUS não permitiu confirmar este agendamento.';
            throw new Error(msgPerm);
        }

        const urlCarregar = `/gsus-integrado/confirmarProcedimentoRealizado.do?action=carregarInterfaceConfirmar&codAgendamento=${codAg}&codPaciente=${prontLimpo}${paramSolicitacao}`;
        const respTela = await fetch(urlCarregar, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formPesq.toString()
        });
        const htmlTela = await respTela.text();
        const docTela = new DOMParser().parseFromString(htmlTela, 'text/html');
        const formEl = docTela.querySelector('form[name="confirmarProcedimentoRealizadoForm"]');

        if (!formEl) {
            throw new Error('Não foi possível abrir o formulário de confirmação do procedimento no GSUS.');
        }

        const chkNaoRealizado = docTela.querySelector(`#agruparCodAgendamentoNaoRealizado${codAg}`) ||
              docTela.querySelector('input[name="checkboxCodProcedimentoNaoRealizadoAgrupado"]');

        if (!chkNaoRealizado || !chkNaoRealizado.value) {
            throw new Error('Checkbox "Não Realizado" não encontrado para este agendamento.');
        }

        const valorCheckbox = chkNaoRealizado.value;
        const valorMotivoFinal = `${codAg}-${codMotivoNaoRealizado}`;
        const acaoForm = formEl.querySelector('input[name="acao"]')?.value || 'incluir';

        const payloadSalvar = new URLSearchParams();
        formEl.querySelectorAll('input[type="hidden"]').forEach(inp => {
            if (inp.name) payloadSalvar.append(inp.name, inp.value);
        });

        payloadSalvar.set('checkboxCodProcedimentoNaoRealizadoAgrupado', valorCheckbox);
        payloadSalvar.set('codMotivoNaoAtendimentoAgrupado', valorMotivoFinal);
        if (!payloadSalvar.has('codCid')) payloadSalvar.append('codCid', '');

        ['solicitarRetorno', 'solicitarExameInterno', 'solicitarCirurgiaEletiva', 'solicitarInterconsulta', 'solicitarContrarreferencia'].forEach(nomeRadio => {
            if (formEl.querySelector(`input[name="${nomeRadio}"]`)) {
                payloadSalvar.set(nomeRadio, 'false');
            }
        });

        const respSalvar = await fetch(
            `/gsus-integrado/confirmarProcedimentoRealizado.do?action=salvar&acaoConfirmacaoProcedimento=${encodeURIComponent(acaoForm)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: payloadSalvar.toString()
            }
        );

        const txtSalvar = await respSalvar.text();
        if (respSalvar.status >= 400 || txtSalvar.includes('icon_msg_erro.png') || txtSalvar.includes('icon_msg_aviso.png')) {
            const docSalvar = new DOMParser().parseFromString(txtSalvar, 'text/html');
            const msg = docSalvar.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || 'O GSUS retornou um aviso ao salvar o não atendimento.';
            throw new Error(msg);
        }

        return true;
    }

    async function carregarDadosModalCancelamento(ag) {
        const url = `/gsus-integrado/cancelarAgendamentoAmbulatorial.do?action=carregarInterfaceCancelarAgendamento` +
              `&codOfertaHorarioAtual=${ag.codOfertaHorario || ''}` +
              `&codAgendamentoCsvAtual=${ag.codAgendamento || ''}` +
              `&funcionalidadeOrigem=pesquisarAgendamento`;

        const resp = await fetch(url);
        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');

        const selectMotivo = doc.querySelector('select[name*="Motivo"], select[id*="Motivo"], select');
        const textareaDesc = doc.querySelector('textarea');
        const hiddens = Array.from(doc.querySelectorAll('input[type="hidden"]')).map(inp => ({
            name: inp.name,
            value: inp.value
        }));

        const opcoes = selectMotivo
        ? Array.from(selectMotivo.options).map(o => ({ value: o.value, text: o.textContent.trim() }))
        : [];

        let actionSalvar = 'cancelarAgendamento';
        const matchAction = html.match(/cancelarAgendamentoAmbulatorial\.do\?action=([a-zA-Z0-9_]+)/g);
        if (matchAction) {
            const outra = matchAction
            .map(m => m.split('action=')[1])
            .find(a => a && a !== 'carregarInterfaceCancelarAgendamento');
            if (outra) actionSalvar = outra;
        }

        return {
            nomeSelect: selectMotivo ? selectMotivo.name : 'codMotivoCancelamento',
            nomeTextarea: textareaDesc ? textareaDesc.name : 'descricaoMotivo',
            opcoes,
            hiddens,
            actionSalvar
        };
    }

    async function enviarCancelamentoNoGSUS(dadosModal, valorMotivo, textoObs) {
        const formData = new URLSearchParams();
        dadosModal.hiddens.forEach(h => {
            if (h.name) formData.append(h.name, h.value);
        });
        formData.set(dadosModal.nomeSelect, valorMotivo);
        if (dadosModal.nomeTextarea) {
            formData.set(dadosModal.nomeTextarea, textoObs || '');
        }

        const resp = await fetch(`/gsus-integrado/cancelarAgendamentoAmbulatorial.do?action=${dadosModal.actionSalvar}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: formData.toString()
        });

        const txt = await resp.text();
        if (resp.status >= 400 || txt.includes('icon_msg_erro.png') || txt.includes('icon_msg_aviso.png')) {
            const doc = new DOMParser().parseFromString(txt, 'text/html');
            const msg = doc.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || 'Não foi possível concluir o cancelamento.';
            throw new Error(msg);
        }
        return true;
    }

    async function executarTransferenciaReal(agOrigem, ofertaDestino) {
        if (isPresencaConfirmada(agOrigem)) {
            await cancelarAdmissaoNoGSUS(agOrigem.codAgendamento, '200', 'Estorno automático para transferência de horário');
        }

        if (ofertaDestino.situacao.toLowerCase().includes('bloqueado')) {
            const resDesbloq = await desbloquearHorarioNoGSUS(ofertaDestino.codOfertaHorario);
            if (!resDesbloq.ok) {
                const doc = new DOMParser().parseFromString(resDesbloq.texto, 'text/html');
                const msg = doc.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || 'Não foi possível desbloquear o horário automaticamente.';
                throw new Error(msg);
            }
        }

        const codDestino = ofertaDestino.codOfertaHorario || '';
        const codOrigem = agOrigem.codOfertaHorario || '';
        const codAgendamento = agOrigem.codAgendamento || '';

        const parametrosRetorno = serializarJsonImune({
            codOfertaHorarioSelecionado: codDestino,
            codOfertaHorarioAtual: codOrigem,
            codAgendamentoCsvAtual: codAgendamento,
            funcionalidadeOrigem: "transferirAgendamento"
        });

        await fetch(
            `/gsus-integrado/transferirAgendamentoAmbulatorial.do?action=carregarInterfaceTransferirAgendamento` +
            `&codOfertaHorarioSelecionado=${codDestino}` +
            `&codOfertaHorarioAtual=${codOrigem}` +
            `&codAgendamentoCsvAtual=${codAgendamento}` +
            `&funcionalidadeOrigem=transferirAgendamento`
        );

        const formData = new URLSearchParams();
        formData.append('codOfertaHorarioSelecionado', codDestino);
        formData.append('tituloForm', '');
        formData.append('funcaoBotaoVoltar', '');
        formData.append('parametrosRetorno', parametrosRetorno);
        formData.append('urlRetorno', '');
        formData.append('codEasUsuario', '');
        formData.append('dataInicialSemanaAtual', '');
        formData.append('funcionalidadeOrigem', 'transferirAgendamento');
        formData.append('codOfertaHorarioAtual', codOrigem);
        formData.append('codAgendamentoCsvAtual', codAgendamento);
        formData.append('codSolicitacaoRegulacaoAmbulatorial', '');
        formData.append('codRequisicaoCentroDiagnosticoCsv', '');
        formData.append('codPacienteOrigem', '');
        formData.append('observacaoTransferencia', '');

        const url = `/gsus-integrado/transferirAgendamentoAmbulatorial.do?action=transferirAgendamento`;

        const enviarPost = async () => {
            const resp = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: formData.toString()
            });
            const txt = await resp.text();
            return {
                status: resp.status,
                txt,
                avisoHeader: limparHTML(resp.headers.get('avisoAgendamento')),
                avisoConfirmHeader: limparHTML(resp.headers.get('avisoAgendamentoConfirmar'))
            };
        };

        let res = await enviarPost();
        if (res.avisoHeader || res.avisoConfirmHeader) {
            res = await enviarPost();
        }

        if (res.status >= 400 || res.txt.includes('icon_msg_erro.png') || res.txt.includes('icon_msg_aviso.png')) {
            const doc = new DOMParser().parseFromString(res.txt, 'text/html');
            const msgHtml = doc.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || '';
            const detalhes = [res.avisoHeader, res.avisoConfirmHeader, msgHtml].filter(Boolean).join('\n\n');
            throw new Error(detalhes || 'O GSUS retornou um erro ao tentar transferir.');
        }

        return true;
    }

    async function abrirAtendimentoDireto(agOuCod) {
        const isObj = agOuCod && typeof agOuCod === 'object';
        const codAgendamento = isObj ? agOuCod.codAgendamento : agOuCod;
        const prontuario = isObj ? String(agOuCod.prontuario || '').replace(/\D/g, '') : '';
        const dataAtendimento = isObj ? String(agOuCod.data || '').trim() : '';
        const horaAtendimento = isObj ? String(agOuCod.hora || '').trim() : '';
        const profAgendamento = isObj ? normalizarTexto(agOuCod.profissional) : '';
        const usuarioLogado = normalizarTexto(detectarUsuarioLogadoTopo());

        // Guarda a data e a hora do atendimento clicado para preencher Lista de Espera e Declaração de Comparecimento
        if (prontuario && dataAtendimento) {
            sessionStorage.setItem(`gsus_data_atendimento_clicado_${prontuario}`, dataAtendimento);
        }
        if (prontuario && horaAtendimento) {
            sessionStorage.setItem(`gsus_hora_atendimento_clicado_${prontuario}`, horaAtendimento);
        }

        const isMeuPaciente =
              profAgendamento &&
              (profAgendamento === usuarioLogado || profAgendamento === normalizarTexto(CONFIG.nomeProfissionalPadrao));

        // 1º: Sempre tenta abrir a tela oficial de Atendimento (onde existe o menu lateral com Protocolos, Avaliação, etc.)
        const urlValidar = `/gsus-integrado/registrarAtendimento.do?action=validarRegistrarAtendimento&codAgendamentoDTO=${codAgendamento}&tipoAtendimentoDTO=ambulatorial`;
        const resp = await fetch(urlValidar, { method: 'POST' });

        if (resp.status === 200) {
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = `/gsus-integrado/registrarAtendimento.do?action=carregarInterfaceRegistrarAtendimento&codAgendamentoDTO=${codAgendamento}&tipoAtendimentoDTO=ambulatorial&acaoDTO=atender`;
            document.body.appendChild(form);
            form.submit();
        } else if (isObj && isMeuPaciente && prontuario) {
            // 2º: Apenas se o GSUS bloquear a abertura direta (atendimento antigo já encerrado), vai para Pesquisar Prontuário
            irParaPesquisarProntuarioComJustificativa(prontuario);
        } else {
            alert('Este paciente ainda precisa de Admissão (ou escolha de vínculo) antes de abrir o prontuário.');
        }
    }

    function irParaAdmissao(prontuario, codAgendamento = '') {
        const prontLimpo = String(prontuario || '').replace(/\D/g, '');
        sessionStorage.setItem('gsus_auto_admissao_prontuario', prontLimpo);
        if (codAgendamento) {
            sessionStorage.setItem('gsus_auto_admissao_cod_agendamento', String(codAgendamento));
        } else {
            sessionStorage.removeItem('gsus_auto_admissao_cod_agendamento');
        }
        window.location.href = '/gsus-integrado/registrarAdmissaoAmbulatorial.do?action=iniciarProcesso';
    }

    // =========================================================================
    // AUTO-PREENCHIMENTO E REGISTRO COMPLETO NA TELA DE REGISTRAR ADMISSÃO
    // =========================================================================
    if (window.location.href.includes('registrarAdmissaoAmbulatorial.do')) {
        const prontuarioAlvo = sessionStorage.getItem('gsus_auto_admissao_prontuario');
        const codAgAlvo = sessionStorage.getItem('gsus_auto_admissao_cod_agendamento') || '';
        const deveConfirmarSegundaTela = sessionStorage.getItem('gsus_auto_confirmar_admissao') === '1';

        if (prontuarioAlvo || deveConfirmarSegundaTela) {
            if (prontuarioAlvo) {
                sessionStorage.removeItem('gsus_auto_admissao_prontuario');
                sessionStorage.removeItem('gsus_auto_admissao_cod_agendamento');
            }

            let etapaAdm = prontuarioAlvo ? 'pesquisar' : 'confirmar_final';
            let tentativasAdm = 0;
            let obsAdm = null;

            const finalizarFluxoAdm = () => {
                etapaAdm = 'concluido';
                clearInterval(timerAdmissao);
                if (obsAdm) obsAdm.disconnect();
            };

            const processarEtapaAdmissao = () => {
                tentativasAdm++;
                if (tentativasAdm > 180 || etapaAdm === 'concluido') {
                    finalizarFluxoAdm();
                    return;
                }

                // ETAPA 1: Preenche o prontuário e dispara a pesquisa imediatamente
                if (etapaAdm === 'pesquisar') {
                    const campoPront = document.getElementById('codPaciente') || document.querySelector('input[name="codPaciente"]');
                    if (campoPront) {
                        campoPront.value = prontuarioAlvo;
                        campoPront.dispatchEvent(new Event('change', { bubbles: true }));
                        campoPront.dispatchEvent(new Event('blur', { bubbles: true }));

                        etapaAdm = 'selecionar';
                        setTimeout(() => {
                            if (typeof win.botaoPesquisar === 'function') {
                                win.botaoPesquisar();
                            } else {
                                const btnPesq = document.getElementById('btnPesquisar') ||
                                      document.getElementById('btnConsultar') ||
                                      Array.from(document.querySelectorAll('input[type="button"], input[type="submit"], button'))
                                .find(b => normalizarTexto(b.value || b.textContent) === 'pesquisar');
                                if (btnPesq) btnPesq.click();
                            }
                        }, 50);
                    }
                    return;
                }

                // ETAPA 2: Localiza a linha na tabela e marca o checkbox "Selecionar"
                if (etapaAdm === 'selecionar') {
                    const linhasTabela = Array.from(document.querySelectorAll('table tr')).filter(tr => {
                        const chk = tr.querySelector('input[type="checkbox"]:not(:disabled)');
                        if (!chk) return false;
                        const txtSemPontos = (tr.textContent || '').replace(/\./g, '');
                        return txtSemPontos.includes(prontuarioAlvo) || (codAgAlvo && txtSemPontos.includes(codAgAlvo));
                    });

                    if (linhasTabela.length > 0) {
                        const linhaExata = (codAgAlvo && linhasTabela.find(tr => (tr.textContent || '').includes(codAgAlvo))) || linhasTabela[0];
                        const chkSelecionar = linhaExata.querySelector('input[type="checkbox"]:not(:disabled)');

                        if (chkSelecionar) {
                            if (!chkSelecionar.checked) {
                                chkSelecionar.click();
                                if (!chkSelecionar.checked) {
                                    chkSelecionar.checked = true;
                                    chkSelecionar.dispatchEvent(new Event('change', { bubbles: true }));
                                    chkSelecionar.dispatchEvent(new Event('click', { bubbles: true }));
                                }
                            }
                            etapaAdm = 'registrar_primeira_tela';
                        }
                    }
                }

                // ETAPA 3: Clica em "Registrar Admissão" logo após marcar o checkbox
                if (etapaAdm === 'registrar_primeira_tela') {
                    const botoes = Array.from(document.querySelectorAll('input[type="button"], input[type="submit"], button'));
                    const btnRegistrarAdm = botoes.find(el => {
                        if (el.offsetParent === null || el.disabled) return false;
                        return normalizarTexto(el.value || el.textContent || '') === 'registrar admissao';
                    });

                    if (btnRegistrarAdm) {
                        sessionStorage.setItem('gsus_auto_confirmar_admissao', '1');
                        etapaAdm = 'confirmar_final';
                        setTimeout(() => btnRegistrarAdm.click(), 50);
                    }
                    return;
                }

                // ETAPA 4: Na segunda tela ("Confirmar Admissão"), clica imediatamente
                if (etapaAdm === 'confirmar_final') {
                    const botoes = Array.from(document.querySelectorAll('input[type="button"], input[type="submit"], button'));
                    const btnConfirmarFinal = botoes.find(el => {
                        if (el.offsetParent === null || el.disabled) return false;
                        return normalizarTexto(el.value || el.textContent || '') === 'confirmar admissao';
                    });

                    if (btnConfirmarFinal) {
                        sessionStorage.removeItem('gsus_auto_confirmar_admissao');
                        finalizarFluxoAdm();
                        setTimeout(() => btnConfirmarFinal.click(), 50);
                    }
                }
            };

            const timerAdmissao = setInterval(processarEtapaAdmissao, 80);

            if (document.body) {
                obsAdm = new MutationObserver(() => processarEtapaAdmissao());
                obsAdm.observe(document.body, { childList: true, subtree: true });
            }

            processarEtapaAdmissao();
        }
    }

    // =========================================================================
    // CORTINA VISUAL DE ASSINATURA DIGITAL (OCULTA A TELA NATIVA DO GSUS)
    // =========================================================================
    // Se estiver na tela de assinatura e o modo Original Puro NÃO estiver ativo,
    // esconde imediatamente a cara do GSUS antes mesmo de qualquer renderização!
    if (
        window.location.href.includes('assinarDocumento.do') &&
        localStorage.getItem('gsus_modo_original_puro') !== '1' &&
        sessionStorage.getItem('gsus_forcar_ver_gsus_assinatura') !== '1'
    ) {
        if (!document.getElementById('gsus-cortina-assinatura-style')) {
            const stPre = document.createElement('style');
            stPre.id = 'gsus-cortina-assinatura-style';
            stPre.textContent = `
                html, body { overflow: hidden !important; background: #f1f5f9 !important; }
                body > *:not(#gsus-cortina-assinatura) {
                    opacity: 0 !important;
                    visibility: hidden !important;
                    pointer-events: none !important;
                }
                @keyframes gsusSpinAssinatura {
                    to { transform: rotate(360deg); }
                }
            `;
            (document.head || document.documentElement).appendChild(stPre);
        }
    }

    function limparFlagsAssinaturaOculta() {
        sessionStorage.removeItem('gsus_modo_assinatura_oculto');
        sessionStorage.removeItem('gsus_auto_assinar_geral');
        sessionStorage.removeItem('gsus_assinatura_etapa');
        sessionStorage.removeItem('gsus_assinatura_ts');
        sessionStorage.removeItem('gsus_forcar_ver_gsus_assinatura');
    }

    function removerCortinaAssinatura() {
        const st = document.getElementById('gsus-cortina-assinatura-style');
        if (st) st.remove();
        const el = document.getElementById('gsus-cortina-assinatura');
        if (el) el.remove();
    }

    function mostrarCortinaAssinatura(titulo = 'Assinando documentos...', subtitulo = 'Aguarde enquanto o processo é preparado...', modo = 'loading') {
        if (!document.getElementById('gsus-cortina-assinatura-style')) {
            const st = document.createElement('style');
            st.id = 'gsus-cortina-assinatura-style';
            st.textContent = `
                html, body { overflow: hidden !important; background: #f1f5f9 !important; }
                body > *:not(#gsus-cortina-assinatura) {
                    opacity: 0 !important;
                    visibility: hidden !important;
                    pointer-events: none !important;
                }
                @keyframes gsusSpinAssinatura {
                    to { transform: rotate(360deg); }
                }
            `;
            (document.head || document.documentElement).appendChild(st);
        }

        let cortina = document.getElementById('gsus-cortina-assinatura');
        if (!cortina) {
            cortina = document.createElement('div');
            cortina.id = 'gsus-cortina-assinatura';
            cortina.style.cssText = `
                position: fixed; inset: 0; z-index: 2147483646;
                background: linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%);
                display: flex; align-items: center; justify-content: center;
                font-family: 'Segoe UI', Arial, sans-serif; padding: 16px; box-sizing: border-box;
                opacity: 1 !important; visibility: visible !important; pointer-events: auto !important;
            `;
            cortina.innerHTML = `
                <div style="background:#fff; width:420px; max-width:94vw; border-radius:14px; padding:28px 24px 20px; box-shadow:0 20px 50px rgba(15,23,42,0.16); text-align:center; border:1px solid #e2e8f0;">
                    <div id="gsus-cortina-icone-wrap" style="width:54px; height:54px; margin:0 auto 16px; display:flex; align-items:center; justify-content:center; position:relative;">
                        <div id="gsus-cortina-spinner" style="position:absolute; inset:0; border:3.5px solid #dbeafe; border-top-color:#165C9F; border-radius:50%; animation:gsusSpinAssinatura 0.85s linear infinite;"></div>
                        <span id="gsus-cortina-emoji" style="font-size:22px; line-height:1;">✍️</span>
                    </div>
                    <div id="gsus-cortina-titulo" style="font-size:16px; font-weight:700; color:#0f3d6e; margin-bottom:6px;"></div>
                    <div id="gsus-cortina-sub" style="font-size:12.5px; color:#64748b; line-height:1.45; min-height:18px;"></div>
                    <div style="margin-top:22px; padding-top:14px; border-top:1px solid #f1f5f9; display:flex; justify-content:center; gap:10px;">
                        <button type="button" id="gsus-cortina-btn-painel" style="padding:6px 12px; border:1px solid #cbd5e1; background:#f8fafc; color:#334155; border-radius:6px; font-size:11.5px; font-weight:600; cursor:pointer;">⬅️ Voltar ao Painel</button>
                        <button type="button" id="gsus-cortina-btn-ver-gsus" style="padding:6px 12px; border:1px solid #e2e8f0; background:#fff; color:#64748b; border-radius:6px; font-size:11.5px; cursor:pointer;">👁️ Mostrar tela GSUS</button>
                    </div>
                </div>
            `;
            (document.body || document.documentElement).appendChild(cortina);

            cortina.querySelector('#gsus-cortina-btn-painel').onclick = () => {
                limparFlagsAssinaturaOculta();
                localStorage.removeItem('gsus_job_pos_assinatura_central');
                window.location.href = '/gsus-integrado/inicial.do?action=carregarEASPadrao';
            };

            cortina.querySelector('#gsus-cortina-btn-ver-gsus').onclick = () => {
                limparFlagsAssinaturaOculta();
                sessionStorage.setItem('gsus_forcar_ver_gsus_assinatura', '1');
                removerCortinaAssinatura();
            };
        } else if (document.body && cortina.parentElement !== document.body) {
            document.body.appendChild(cortina);
        }

        const elTitulo = cortina.querySelector('#gsus-cortina-titulo');
        const elSub = cortina.querySelector('#gsus-cortina-sub');
        const elSpinner = cortina.querySelector('#gsus-cortina-spinner');
        const elEmoji = cortina.querySelector('#gsus-cortina-emoji');

        if (elTitulo) elTitulo.textContent = titulo;
        if (elSub) elSub.textContent = subtitulo;

        if (modo === 'sucesso') {
            if (elSpinner) elSpinner.style.display = 'none';
            if (elEmoji) elEmoji.textContent = '✅';
        } else if (modo === 'info') {
            if (elSpinner) elSpinner.style.display = 'none';
            if (elEmoji) elEmoji.textContent = 'ℹ️';
        } else if (modo === 'alerta') {
            if (elSpinner) elSpinner.style.display = 'none';
            if (elEmoji) elEmoji.textContent = '⚠️';
        } else {
            if (elSpinner) elSpinner.style.display = 'block';
            if (elEmoji) elEmoji.textContent = '✍️';
        }
    }

    window.gsusMostrarCortinaAssinatura = mostrarCortinaAssinatura;

    if (!window.location.href.includes('assinarDocumento.do')) {
        limparFlagsAssinaturaOculta();
    }

    // =========================================================================
    // CAPTURA DE PRONTUÁRIO AO CLICAR EM "ASSINAR DOCUMENTO" (Nativo ou Painel)
    // =========================================================================
    if (win.codPacienteDTO) {
        const prontLimpoAtual = String(win.codPacienteDTO).replace(/\D/g, '');
        if (prontLimpoAtual) {
            document.addEventListener('click', (e) => {
                const alvo = e.target.closest('a, button, input[type="button"], input[type="submit"], td, div, span');
                if (!alvo) return;
                const assinaturaMatch = (
                    (alvo.getAttribute('href') || '') + ' ' +
                    (alvo.getAttribute('onclick') || '') + ' ' +
                    (alvo.value || '') + ' ' +
                    (alvo.textContent || '')
                );
                if (/assinarDocumento\.do|assinar\s+documento/i.test(assinaturaMatch)) {
                    sessionStorage.setItem('gsus_auto_assinar_prontuario', prontLimpoAtual);
                    sessionStorage.setItem('gsus_modo_assinatura_oculto', '1');
                }
            }, true);
        }
    }

    // =========================================================================
    // AUTO-ASSINATURA DIGITAL DE DOCUMENTOS (PREENCHER PRONTUÁRIO + PESQUISAR + ASSINAR LOTE)
    // =========================================================================
    function dispararAssinaturaEmLote() {
        const chkTodos = document.getElementById('checkboxSelecionarTodos');
        if (chkTodos && !chkTodos.disabled) {
            if (!chkTodos.checked) {
                chkTodos.checked = true;
                if (typeof win.onChangeSelecionarTodos === 'function') {
                    win.onChangeSelecionarTodos(chkTodos);
                } else {
                    chkTodos.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }
        }

        const marcados = Array.from(document.querySelectorAll('input[name="codArquivoArray"]:checked')).map(i => i.value);
        if (marcados.length === 0) return false;

        const btnLote = document.querySelector(
            '#divAssinarTodos a, #divAssinarTodos input, #iconeAssinarTodos a, ' +
            'a[href*="AssinaturaQualificada"], input[value*="Assinar"]'
        );

        if (btnLote && btnLote.offsetParent !== null) {
            btnLote.click();
        } else if (typeof win.carregarModalAssinaturaQualificada === 'function') {
            win.carregarModalAssinaturaQualificada(marcados.join(','));
        }
        return true;
    }

    if (window.location.href.includes('assinarDocumento.do')) {
        let jaDisparouLista = false;
        let jaClicouAssinarModal = false;
        let jaConcluiuRetorno = false;

        const prontAutoAssinar = sessionStorage.getItem('gsus_auto_assinar_prontuario') || localStorage.getItem('gsus_auto_assinar_prontuario');
        sessionStorage.removeItem('gsus_auto_assinar_prontuario');
        localStorage.removeItem('gsus_auto_assinar_prontuario');

        const autoAssinarGeral = sessionStorage.getItem('gsus_auto_assinar_geral') === '1';
        sessionStorage.removeItem('gsus_auto_assinar_geral');

        const forcarVerGsus = sessionStorage.getItem('gsus_forcar_ver_gsus_assinatura') === '1';
        const painelAtivo = localStorage.getItem('gsus_modo_original_puro') !== '1';

        // Sempre que o painel estiver ativo (e o usuário não tiver clicado explicitamente em "Mostrar tela GSUS"),
        // mantém a cortina 100% ativa em todas as etapas e reloads de assinarDocumento.do!
        const modoOcultoAtivo = painelAtivo && !forcarVerGsus;

        if (modoOcultoAtivo) {
            sessionStorage.setItem('gsus_modo_assinatura_oculto', '1');
            mostrarCortinaAssinatura('Assinando documentos...', 'Localizando documentos pendentes no GSUS...');
        }

        const obterTextoApenasMensagensServidor = () => {
            const seletores = '#msgs_servidor, #mensagens, .msg_erro, .msg_aviso, .msg_sucesso, .mensagem, #__msgVerificador';
            const els = Array.from(document.querySelectorAll(seletores));
            return els.map(e => e.textContent || '').join(' ').replace(/\s+/g, ' ').trim();
        };

        const limparMensagensAntigasDOM = () => {
            const boxMsgs = document.getElementById('msgs_servidor');
            if (boxMsgs) boxMsgs.innerHTML = '';
            document.querySelectorAll('.msg_erro, .msg_aviso').forEach(el => { el.textContent = ''; });
        };

        const acionarBotaoPesquisarGSUS = () => {
            limparMensagensAntigasDOM();
            sessionStorage.setItem('gsus_assinatura_etapa', 'pesquisado');
            sessionStorage.setItem('gsus_assinatura_ts', String(Date.now()));
            window._gsusAguardandoPesquisaPront = false;

            if (typeof win.botaoPesquisar === 'function') {
                win.botaoPesquisar();
            } else {
                const btnPesq = document.getElementById('btnPesquisar') ||
                    document.querySelector('input[value="Pesquisar"], button[onclick*="botaoPesquisar"]');
                if (btnPesq) btnPesq.click();
            }
        };

        const isIniciarProcesso = /action=iniciarProcesso/i.test(window.location.search || '');
        const etapaAnterior = sessionStorage.getItem('gsus_assinatura_etapa') || '';

        if (prontAutoAssinar) {
            window._gsusAguardandoPesquisaPront = true;
            sessionStorage.setItem('gsus_assinatura_etapa', 'preparando');

            setTimeout(() => {
                const campoPront = document.getElementById('codPaciente') || document.querySelector('input[name="codPaciente"]');
                if (campoPront) {
                    campoPront.value = prontAutoAssinar;
                    campoPront.dispatchEvent(new Event('change', { bubbles: true }));
                    campoPront.dispatchEvent(new Event('blur', { bubbles: true }));
                    setTimeout(acionarBotaoPesquisarGSUS, 400);
                } else {
                    window._gsusAguardandoPesquisaPront = false;
                }
            }, 250);
        } else if (autoAssinarGeral || (modoOcultoAtivo && isIniciarProcesso && etapaAnterior !== 'pesquisado')) {
            window._gsusAguardandoPesquisaPront = true;
            sessionStorage.setItem('gsus_assinatura_etapa', 'preparando');

            setTimeout(() => {
                const campoPront = document.getElementById('codPaciente') || document.querySelector('input[name="codPaciente"]');
                if (campoPront && campoPront.value) {
                    campoPront.value = '';
                    campoPront.dispatchEvent(new Event('change', { bubbles: true }));
                }
                setTimeout(acionarBotaoPesquisarGSUS, 250);
            }, 200);
        }

        const buscarEBaixarAssinadosJob = async (job, codigosRecemAssinados = []) => {
            if (!job || !Array.isArray(job.rotulos) || job.rotulos.length === 0) return;

            const prontLimpo = String(job.prontuario || '').replace(/\D/g, '');
            const hojeReal = formatarDataBR(new Date());
            const dataIni = (job.dataBR && parseDataBR(job.dataBR) < parseDataBR(hojeReal)) ? job.dataBR : hojeReal;

            const codEasTela = document.getElementById('codEasAssinatura')?.value || CONFIG.codEasUsuario;
            const idProfTela = document.getElementById('idProfissionalSaudeAssinatura')?.value || '';

            const fd = new URLSearchParams();
            fd.append('codEasAssinatura', codEasTela);
            fd.append('ordenacao', 'codArquivo');
            fd.append('ordenacaoInversa', 'true');
            fd.append('indice', '1');
            fd.append('totalRegistros', '');
            fd.append('codPaciente', prontLimpo);
            fd.append('nomePaciente', '');
            fd.append('idProfissionalSaudeAssinatura', idProfTela);
            fd.append('codArquivoSubtipoDocumento', '');
            fd.append('situacaoAssinatura', 'assinadoCompleto');
            fd.append('dataRegistroInicial', dataIni);
            fd.append('dataRegistroFinal', hojeReal);

            const resp = await fetch('/gsus-integrado/assinarDocumento.do?action=pesquisar', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-Prototype-Version': '1.6.0.3'
                },
                body: fd.toString()
            });
            const html = await resp.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');

            const setRecemAssinados = new Set(codigosRecemAssinados.map(c => parseInt(c, 10)).filter(Boolean));
            const assinados = [];

            doc.querySelectorAll('#list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao').forEach(tr => {
                const href = tr.querySelector('a[href*="emitirArquivo"]')?.getAttribute('href') || '';
                const mCodAcesso = href.match(/emitirArquivo\(\s*'([^']+)'\s*\)/);
                const codArquivo = tr.querySelector('[id$="_codArquivo"]')?.textContent.trim() || '';
                const subtipo = tr.querySelector('[id$="_descArquivoSubtipoDocumento"]')?.textContent.trim() || '';
                if (codArquivo && mCodAcesso) {
                    assinados.push({
                        codNum: parseInt(codArquivo, 10) || 0,
                        codigoAcesso: mCodAcesso[1],
                        subtipo
                    });
                }
            });

            let candidatos = assinados.filter(a =>
                !/relat[óo]rio especializado|ficha de atendimento/i.test(a.subtipo)
            );

            if (setRecemAssinados.size > 0) {
                const filtradosPorMsg = candidatos.filter(a => setRecemAssinados.has(a.codNum));
                if (filtradosPorMsg.length > 0) candidatos = filtradosPorMsg;
            } else if (job.maxCodAntes) {
                candidatos = candidatos.filter(a => a.codNum > job.maxCodAntes);
            }

            candidatos.sort((a, b) => a.codNum - b.codNum);
            const docsParaBaixar = candidatos.slice(-job.rotulos.length);

            for (let i = 0; i < docsParaBaixar.length; i++) {
                const rotulo = job.rotulos[i] || `Documento_${i + 1}`;
                const nomeArq = `${rotulo}_${abreviarNome(job.nomePaciente || 'Paciente').replace(/\s+/g, '_')}.pdf`;
                const urlPdf = `/gsus-integrado/utilInfrasaude.do?action=emitirGerarArquivo&codigoAcessoArquivo=${encodeURIComponent(docsParaBaixar[i].codigoAcesso)}`;

                const rPdf = await fetch(urlPdf, { credentials: 'include' });
                if (rPdf.ok) {
                    const blob = await rPdf.blob();
                    const blobUrl = URL.createObjectURL(blob);
                    const linkDown = document.createElement('a');
                    linkDown.href = blobUrl;
                    linkDown.download = nomeArq;
                    document.body.appendChild(linkDown);
                    linkDown.click();
                    linkDown.remove();
                    setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
                    await new Promise(r => setTimeout(r, 700));
                }
            }
        };

        const verificarConclusaoEDownload = async () => {
            if (jaConcluiuRetorno || window._gsusAguardandoPesquisaPront) return;

            const rawJob = localStorage.getItem('gsus_job_pos_assinatura_central');
            const estaOculto = modoOcultoAtivo || sessionStorage.getItem('gsus_modo_assinatura_oculto') === '1';
            if (!rawJob && !estaOculto) return;

            const txtMsgsServidor = obterTextoApenasMensagensServidor();
            const txtPagina = Array.from(document.body ? document.body.querySelectorAll('div, td, span, p, li, b, strong') : [])
                .filter(el => !el.closest('#gsus-cortina-assinatura'))
                .map(el => el.childNodes.length === 1 && el.childNodes[0].nodeType === 3 ? el.textContent : '')
                .join(' ')
                .replace(/\s+/g, ' ');

            // 1. Verifica se assinou com sucesso
            const assinouSucesso = /assinados?\s+com\s+sucesso|assinado\(s\)\s+com\s+sucesso/i.test(txtMsgsServidor || txtPagina);
            if (assinouSucesso) {
                jaConcluiuRetorno = true;
                localStorage.removeItem('gsus_job_pos_assinatura_central');
                limparFlagsAssinaturaOculta();

                const matchCodigos = (txtMsgsServidor || txtPagina).match(/c[óo]digos?\s*\(([\d,\s]+)\)\s*assinados?/i);
                const codigosRecemAssinados = matchCodigos
                    ? matchCodigos[1].split(',').map(s => s.trim()).filter(Boolean)
                    : [];

                let job = null;
                try { job = rawJob ? JSON.parse(rawJob) : null; } catch (e) {}

                const temDownloads = Boolean(job && Array.isArray(job.rotulos) && job.rotulos.length > 0);
                if (estaOculto) {
                    mostrarCortinaAssinatura(
                        temDownloads ? 'Assinado! Baixando documentos...' : 'Assinatura concluída!',
                        'Retornando automaticamente ao Painel Central...',
                        'sucesso'
                    );
                }

                if (temDownloads) {
                    try {
                        await buscarEBaixarAssinadosJob(job, codigosRecemAssinados);
                    } catch (e) {
                        console.warn('Erro ao baixar PDFs pós-assinatura:', e);
                    }
                }

                setTimeout(() => {
                    window.location.href = '/gsus-integrado/inicial.do?action=carregarEASPadrao';
                }, temDownloads ? 1400 : 600);
                return;
            }

            // 2. Verifica se a pesquisa automática não encontrou nenhum documento pendente
            const etapa = sessionStorage.getItem('gsus_assinatura_etapa');
            const tsPesquisa = Number(sessionStorage.getItem('gsus_assinatura_ts') || '0');
            const itensNaTela = document.querySelectorAll('input[name="codArquivoArray"]').length;

            if (
                estaOculto &&
                etapa === 'pesquisado' &&
                !jaDisparouLista &&
                itensNaTela === 0 &&
                (Date.now() - tsPesquisa > 350) &&
                /nenhum\s+registro\s+encontrado/i.test(txtMsgsServidor || txtPagina)
            ) {
                jaConcluiuRetorno = true;
                localStorage.removeItem('gsus_job_pos_assinatura_central');
                limparFlagsAssinaturaOculta();

                mostrarCortinaAssinatura(
                    'Nenhum documento pendente',
                    'Não há arquivos aguardando assinatura. Voltando ao Painel...',
                    'info'
                );

                setTimeout(() => {
                    window.location.href = '/gsus-integrado/inicial.do?action=carregarEASPadrao';
                }, 1000);
                return;
            }

            // 3. Caso falte campo obrigatório APENAS dentro da caixa de erro do servidor (ignora a legenda verde fixa da tela!)
            if (
                estaOculto &&
                etapa === 'pesquisado' &&
                (Date.now() - tsPesquisa > 500) &&
                /preencha\s+pelo\s+menos\s+um\s+dos\s+campos|informe\s+o\s+profissional/i.test(txtMsgsServidor)
            ) {
                mostrarCortinaAssinatura(
                    'Filtro adicional necessário no GSUS',
                    'O GSUS pediu a seleção manual do profissional ou prontuário.',
                    'alerta'
                );
            }
        };

        const obsAssinatura = new MutationObserver(() => {
            verificarConclusaoEDownload();

            if (window._gsusAguardandoPesquisaPront) return;

            const estaOculto = modoOcultoAtivo || sessionStorage.getItem('gsus_modo_assinatura_oculto') === '1';
            const chkTodos = document.getElementById('checkboxSelecionarTodos');
            const itensDisponiveis = document.querySelectorAll('input[name="codArquivoArray"]:not(:disabled)');

            if (!jaDisparouLista && chkTodos && !chkTodos.disabled && itensDisponiveis.length > 0) {
                jaDisparouLista = true;
                sessionStorage.setItem('gsus_assinatura_etapa', 'selecionando');
                if (estaOculto) {
                    mostrarCortinaAssinatura(
                        `Assinando ${itensDisponiveis.length} documento(s)...`,
                        'Selecionando arquivos e abrindo certificado digital...'
                    );
                }
                setTimeout(() => dispararAssinaturaEmLote(), 350);
            }

            const btnAssinar = document.getElementById('btnAssinar');
            const comboCert = document.getElementById('combo_certificados');
            if (!jaClicouAssinarModal && btnAssinar && comboCert && comboCert.options.length > 0) {
                let idxValido = comboCert.selectedIndex;
                const ehOpcaoValida = (opt) => {
                    const txt = String(opt?.text || '').trim();
                    const val = String(opt?.value || '').trim();
                    return Boolean(txt && val && !/^--|^selecione/i.test(txt) && !/EXPIRADO|INV[ÁA]LIDO/i.test(txt));
                };

                if (idxValido < 0 || !ehOpcaoValida(comboCert.options[idxValido])) {
                    for (let i = 0; i < comboCert.options.length; i++) {
                        if (ehOpcaoValida(comboCert.options[i])) {
                            idxValido = i;
                            comboCert.selectedIndex = i;
                            comboCert.dispatchEvent(new Event('change', { bubbles: true }));
                            break;
                        }
                    }
                }

                if (idxValido >= 0 && ehOpcaoValida(comboCert.options[idxValido])) {
                    jaClicouAssinarModal = true;
                    sessionStorage.setItem('gsus_assinatura_etapa', 'aguardando_pin');
                    if (estaOculto) {
                        mostrarCortinaAssinatura(
                            'Aguardando PIN do Certificado...',
                            'Digite sua senha/PIN na janela do assinador para concluir.'
                        );
                    }
                    setTimeout(() => {
                        if (typeof win.assinar === 'function') {
                            win.assinar();
                        } else {
                            btnAssinar.click();
                        }
                    }, 350);
                } else if (estaOculto) {
                    mostrarCortinaAssinatura(
                        'Certificado digital não localizado',
                        'Verifique se o seu token/certificado está conectado.',
                        'alerta'
                    );
                }
            }
        });

        if (document.body) {
            obsAssinatura.observe(document.body, { childList: true, subtree: true });
        } else {
            document.addEventListener('DOMContentLoaded', () => {
                obsAssinatura.observe(document.body, { childList: true, subtree: true });
            });
        }
        setInterval(verificarConclusaoEDownload, 500);
    }

    //PARTE 2 COPIAR COLAR//

    // =========================================================================
    // AUTO-CÓPIA DO ÚLTIMO ATENDIMENTO (PSICOLOGIA DO PROFISSIONAL LOGADO) -> AVALIAÇÃO
    // =========================================================================
    let prontuarioExigePermissaoAtual = false;

    const isTelaProntuarioNoAtendimento =
          document.forms['pesquisarProntuarioForm'] &&
          typeof win.registrarAvaliacao === 'function' &&
          win.codControleAtendimentoDTO;

    if (isTelaProntuarioNoAtendimento) {
        const chaveJaFez = `gsus_auto_eval_feito_${win.codControleAtendimentoDTO}`;
        const isPsicologo =
              String(win.codCboDTO || '').startsWith('2515') ||
              String(win.codEspecialidadeProfissionalSaudeDTO || '') === '7';

        if (isPsicologo && !sessionStorage.getItem(chaveJaFez)) {
            let tentativas = 0;
            const checarInterval = setInterval(async () => {
                tentativas++;

                if (domAtualExigePermissaoAcesso()) {
                    clearInterval(checarInterval);
                    prontuarioExigePermissaoAtual = true;
                    return;
                }

                const todosCards = Array.from(document.querySelectorAll('#pesquisaAjax .card_atendimento'));

                if (todosCards.length > 0) {
                    clearInterval(checarInterval);
                    sessionStorage.setItem(chaveJaFez, '1');

                    const codPacStr = String(win.codPacienteDTO || '');
                    const dtoParams = win.registrarAtendimentoDTO ? String(win.registrarAtendimentoDTO) : `&codPacienteDTO=${codPacStr}`;

                    // Filtra os cards de Psicologia (até os 6 mais recentes)
                    const cardsPsico = todosCards.filter(card => {
                        const tagProc = (card.querySelector('.tag_procedimento')?.textContent || '').trim().toUpperCase();
                        return tagProc.includes('ATENDIMENTO EM PSICOLOGIA');
                    }).slice(0, 6);

                    let htmlConteudoEncontrado = '';

                    for (const card of cardsPsico) {
                        let htmlCard = '';
                        const bodyCard = card.querySelector('.card_body');

                        if (bodyCard && bodyCard.querySelector('.pesquisa_prontuario_tabela_conteudo')) {
                            htmlCard = bodyCard.innerHTML;
                        } else {
                            const header = card.querySelector('.card_header');
                            const onMouseDown = header ? (header.getAttribute('onmousedown') || '') : '';
                            const matchArgs = onMouseDown.match(/listarConteudoPesquisaProntuario\('([^']*)',\s*'([^']*)',\s*'([^']*)'/);
                            if (matchArgs) {
                                try {
                                    const urlItem = `/gsus-integrado/pesquisarProntuario.do?action=listarConteudo` +
                                          `&codAgendamentoPesquisaProntuario=${matchArgs[1]}` +
                                          `&codProntoAtendimentoPesquisaProntuario=${matchArgs[2]}` +
                                          `&codInternacaoPesquisaProntuario=${matchArgs[3]}` +
                                          dtoParams;
                                    const r = await fetch(urlItem, {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                                        body: 'tipoAdmissao=1'
                                    });
                                    htmlCard = await r.text();
                                } catch (e) {}
                            }
                        }

                        if (!htmlCard) continue;

                        const docTemp = new DOMParser().parseFromString(htmlCard, 'text/html');
                        const textoCompletoCard = (card.innerText || '') + ' ' + (docTemp.body?.innerText || '');

                        if (textoPertenceAoProfissionalLogado(textoCompletoCard)) {
                            htmlConteudoEncontrado = htmlCard;
                            break;
                        }
                    }

                    if (htmlConteudoEncontrado) {
                        const docCard = new DOMParser().parseFromString(htmlConteudoEncontrado, 'text/html');
                        const dadosCopiados = {
                            codPaciente: codPacStr,
                            queixa: '',
                            historiaMorbidaAtual: '',
                            exameFisico: '',
                            conduta: ''
                        };

                        const linhas = docCard.querySelectorAll('.pesquisa_prontuario_tabela_conteudo tr');
                        linhas.forEach(tr => {
                            const tipo = (tr.querySelector('.tipo')?.textContent || '').trim().toLowerCase();
                            const desc = (tr.querySelector('.descricao')?.textContent || '').trim();
                            if (!desc) return;

                            if (tipo.includes('queixa principal')) dadosCopiados.queixa = desc;
                            else if (tipo.includes('história mórbida atual') || tipo.includes('historia morbida atual')) dadosCopiados.historiaMorbidaAtual = desc;
                            else if (tipo.includes('exame físico') || tipo.includes('exame fisico')) dadosCopiados.exameFisico = desc;
                            else if (tipo.includes('conduta')) dadosCopiados.conduta = desc;
                        });

                        sessionStorage.setItem('gsus_copia_ultima_avaliacao', serializarJsonImune(dadosCopiados));

                        const linkPdf = Array.from(docCard.querySelectorAll('a[href*="emitirArquivoInfrassaude"]'))
                        .find(a => {
                            const txtNorm = normalizarTexto((a.textContent || '') + ' ' + (a.getAttribute('title') || ''));
                            return txtNorm.includes('relatorio especializado') || txtNorm.includes('ficha de atendimento obrigatoria');
                        }) || docCard.querySelector('a[href*="emitirArquivoInfrassaude"]');

                        if (linkPdf) {
                            const tituloLink = (linkPdf.getAttribute('title') || '') + ' ' + (linkPdf.textContent || '');
                            const tipoSalvoLocal = codPacStr ? localStorage.getItem(`gsus_tipo_protocolo_paciente_${codPacStr}`) : null;
                            const isDepInicial = /dependente/i.test(tituloLink) || tipoSalvoLocal === '358';

                            sessionStorage.setItem('gsus_copia_protocolo', serializarJsonImune({
                                codPaciente: codPacStr,
                                isDependente: isDepInicial,
                                dataNascimento: null,
                                campos: {}
                            }));

                            const matchCod = (linkPdf.getAttribute('href') || '').match(/emitirArquivoInfrassaude\('(\d+)'\)/);
                            if (matchCod) {
                                const dadosPdf = await extrairDadosPdfProtocolo(matchCod[1], tituloLink);
                                if (dadosPdf) {
                                    dadosPdf.isDependente = /dependente/i.test(tituloLink) || dadosPdf.isDependente;
                                    sessionStorage.setItem('gsus_copia_protocolo', serializarJsonImune(dadosPdf));
                                    if (codPacStr) {
                                        localStorage.setItem(`gsus_tipo_protocolo_paciente_${codPacStr}`, dadosPdf.isDependente ? '358' : '357');
                                    }
                                }
                            }
                        }
                    }

                    win.registrarAvaliacao();
                } else if (tentativas > 40) {
                    clearInterval(checarInterval);
                    if (!domAtualExigePermissaoAcesso()) {
                        sessionStorage.setItem(chaveJaFez, '1');
                        win.registrarAvaliacao();
                    }
                }
            }, 300);
        }
    }

    // =========================================================================
    // CONSULTA E CACHE DE RG E CPF DO PACIENTE NO GSUS (PARA DECLARAÇÃO E ENCAMINHAMENTO)
    // =========================================================================
    async function obterDocumentosPessoaisPacienteGSUS(codPaciente, forcarCompleta = false) {
        const prontLimpo = String(codPaciente || '').replace(/\D/g, '');
        if (!prontLimpo) {
            return {
                rg: '', cpf: '', dataNascimento: '', telefone: '',
                logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', enderecoCompleto: '',
                nomeMae: '', nomePai: '', nomeResponsavel: '', cpfResponsavel: ''
            };
        }

        const chaveCache = `gsus_docs_pessoais_v2_${prontLimpo}`;
        if (forcarCompleta) {
            try {
                localStorage.removeItem(chaveCache);
                localStorage.removeItem(`gsus_docs_pessoais_${prontLimpo}`);
            } catch (e) {}
        } else {
            try {
                const salvo = JSON.parse(localStorage.getItem(chaveCache) || 'null');
                if (
                    salvo &&
                    (salvo.rg || salvo.cpf || salvo.telefone || salvo.logradouro) &&
                    ('nomeMae' in salvo || 'nomePai' in salvo)
                ) {
                    return salvo;
                }
            } catch (e) {}
        }

        let rgAchado = '';
        let cpfAchado = '';
        let nascAchado = '';
        let telAchado = '';
        let tipoLogrAchado = '';
        let logrAchado = '';
        let numAchado = '';
        let complAchado = '';
        let bairroAchado = '';
        let cidadeAchada = '';
        let maeAchada = '';
        let paiAchado = '';
        let respAchado = '';
        let cpfRespAchado = '';

        const limparRotulo = (txt) => normalizarTexto(txt).replace(/[:*]/g, '').replace(/\s+/g, ' ').trim();
        const ehNomeFiliacaoValido = (v) => {
            const s = String(v || '').replace(/\s+/g, ' ').trim();
            if (!s || s.length < 3 || s === '-') return false;
            const n = normalizarTexto(s);
            return !/^(nao informado|nao consta|sem informacao|ignorado|desconhecido|nao declarado|s\/n|sn)$/i.test(n);
        };

        try {
            // 1ª Fonte Rápida: Modal nativa "Informações sobre o Paciente" (utilActionSame.do)
            const rInfo = await fetch(`/gsus-integrado/utilActionSame.do?action=exibirInformacoesPaciente&codPaciente=${prontLimpo}`);
            if (rInfo.ok) {
                const bufInfo = await rInfo.arrayBuffer();
                const ctInfo = rInfo.headers.get('content-type') || '';
                const htmlInfo = new TextDecoder(/utf-8/i.test(ctInfo) ? 'utf-8' : 'iso-8859-1').decode(bufInfo);
                const docInfo = new DOMParser().parseFromString(htmlInfo, 'text/html');

                docInfo.querySelectorAll('tr').forEach(tr => {
                    const tds = Array.from(tr.querySelectorAll('td, th'));
                    for (let i = 0; i < tds.length - 1; i++) {
                        const rotulo = limparRotulo(tds[i].textContent);
                        const val = (tds[i + 1].textContent || '').replace(/\s+/g, ' ').trim();
                        if (!rotulo || !val || val === '-' || /nao informado/i.test(normalizarTexto(val))) continue;

                        if (!cpfAchado && (rotulo === 'cpf' || (rotulo.startsWith('cpf ') && !rotulo.includes('responsavel')))) {
                            cpfAchado = val;
                        }
                        if (!cpfRespAchado && rotulo.includes('cpf') && (rotulo.includes('responsavel') || rotulo.includes('mae') || rotulo.includes('pai'))) {
                            const mCpfR = val.match(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/);
                            if (mCpfR) cpfRespAchado = formatarCpfMascara(mCpfR[0]);
                        }
                        if (!maeAchada && (rotulo === 'mae' || rotulo === 'nome da mae' || rotulo === 'nome mae') && ehNomeFiliacaoValido(val)) {
                            maeAchada = val.toUpperCase();
                        }
                        if (!paiAchado && (rotulo === 'pai' || rotulo === 'nome do pai' || rotulo === 'nome pai') && ehNomeFiliacaoValido(val)) {
                            paiAchado = val.toUpperCase();
                        }
                        if (!respAchado && (rotulo === 'responsavel' || rotulo === 'nome do responsavel') && ehNomeFiliacaoValido(val)) {
                            respAchado = val.toUpperCase();
                        }
                        if (!rgAchado && (rotulo === 'rg' || rotulo === 'n rg' || rotulo === 'no rg' || rotulo === 'numero do rg' || rotulo === 'documento de identidade' || rotulo.includes('identidade'))) {
                            const limpoRg = val.split(/\s+-\s+|\s+\/\s+|\s+orgao/i)[0].trim();
                            if (/\d{4,}/.test(limpoRg)) rgAchado = limpoRg;
                        }
                        if (!nascAchado && rotulo.includes('nascimento')) {
                            const mDt = val.match(/\d{2}\/\d{2}\/\d{4}/);
                            if (mDt) nascAchado = mDt[0];
                        }
                        if (!tipoLogrAchado && rotulo === 'tipo de logradouro') {
                            tipoLogrAchado = val;
                        }
                        if (!logrAchado && (rotulo === 'logradouro' || rotulo === 'endereco' || rotulo === 'rua' || rotulo === 'nome do logradouro')) {
                            logrAchado = val;
                        }
                        if (!numAchado && (rotulo === 'numero' || rotulo === 'n' || rotulo === 'no' || rotulo === 'num' || rotulo === 'numero residencia')) {
                            numAchado = val;
                        }
                        if (!complAchado && rotulo === 'complemento') {
                            complAchado = val;
                        }
                        if (!bairroAchado && rotulo.includes('bairro')) {
                            bairroAchado = val;
                        }
                        if (!cidadeAchada && (rotulo.includes('municipio de residencia') || rotulo === 'municipio' || rotulo === 'cidade')) {
                            cidadeAchada = val.replace(/\s*-\s*[A-Z]{2}$/i, '').trim();
                        }
                        if (rotulo.includes('telefone') || rotulo.includes('celular') || rotulo.includes('contato')) {
                            if (/\d{4,5}[-\s]?\d{4}/.test(val) && !telAchado.includes(val)) {
                                telAchado = telAchado ? `${telAchado} / ${val}` : val;
                            }
                        }
                    }
                });

                if (!telAchado) {
                    const mTels = (docInfo.body?.innerText || '').match(/\(?\d{2}\)?\s*\d{4,5}-\d{4}/g);
                    if (mTels && mTels.length > 0) {
                        telAchado = Array.from(new Set(mTels.map(t => t.trim()))).slice(0, 2).join(' / ');
                    }
                }
            }
        } catch (e) {}

        // 2ª Fonte (Lupa + Ficha de Alteração de Cadastro) caso ainda falte filiação (pai/mãe), rua, RG ou outro dado
        if (!rgAchado || !cpfAchado || !nascAchado || !telAchado || !logrAchado || !bairroAchado || !cidadeAchada || !maeAchada || !paiAchado) {
            try {
                const paramsAbertura = new URLSearchParams({
                    idCampoCod: 'codPaciente',
                    idCampoNome: 'nomePaciente',
                    desabilitarCamposPesquisa: 'false',
                    permiteSelecionar: 'true',
                    permiteSelecionarInativos: 'true',
                    tipoCadastroPermiteSelecionar: 'C-P',
                    permiteEdicao: 'true',
                    permiteSelecionarOutroEstado: 'false',
                    nomeFuncaoOnChangeCod: 'limparAvisosAgendamento',
                    limpaMensagens: 'true',
                    codPacienteParametro: ''
                });
                await fetch(`/gsus-integrado/cadastrarPacienteLupa.do?action=carregarModalCadastrarPacienteLupa&${paramsAbertura.toString()}`);

                const fd = new URLSearchParams();
                fd.append('idCampoCod', 'codPaciente');
                fd.append('idCampoNome', 'nomePaciente');
                fd.append('codPacienteModalPesquisa', prontLimpo);
                fd.append('permiteSelecionar', 'true');
                fd.append('permiteSelecionarInativos', 'true');
                fd.append('tipoCadastroPermiteSelecionar', 'C-P');
                fd.append('permiteEdicao', 'true');

                const resp = await fetch('/gsus-integrado/cadastrarPacienteLupa.do?action=pesquisar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                    body: fd.toString()
                });
                const bufLupa = await resp.arrayBuffer();
                const ctLupa = resp.headers.get('content-type') || '';
                const html = new TextDecoder(/utf-8/i.test(ctLupa) ? 'utf-8' : 'iso-8859-1').decode(bufLupa);
                const doc = new DOMParser().parseFromString(html, 'text/html');

                const trPac = Array.from(doc.querySelectorAll('#tabelaResultado tr.list_cor_sim, #tabelaResultado tr.list_cor_nao, #list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao'))
                    .find(tr => (tr.textContent || '').replace(/\D/g, '').includes(prontLimpo)) ||
                    doc.querySelector('#tabelaResultado tr.list_cor_sim, #tabelaResultado tr.list_cor_nao, #list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao');

                if (trPac) {
                    const tds = trPac.querySelectorAll('td');
                    if (!maeAchada && tds[4] && ehNomeFiliacaoValido(tds[4].textContent)) {
                        maeAchada = tds[4].textContent.replace(/\s+/g, ' ').trim().toUpperCase();
                    }
                    if (!nascAchado && tds[5]) {
                        const mN = tds[5].textContent.match(/\d{2}\/\d{2}\/\d{4}/);
                        if (mN) nascAchado = mN[0];
                    }
                    if (!cidadeAchada && tds[6]) {
                        cidadeAchada = tds[6].textContent.replace(/\s*-\s*[A-Z]{2}$/i, '').trim();
                    }

                    const txtTr = trPac.textContent || '';
                    const mCpf = txtTr.match(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/);
                    if (!cpfAchado && mCpf) cpfAchado = mCpf[0];
                }

                const urlFicha = `/gsus-integrado/manterPaciente.do?action=carregarInterfaceAlterar&codigoPaciente=${prontLimpo}`;
                const respFicha = await fetch(urlFicha);
                if (respFicha.ok) {
                    const bufFicha = await respFicha.arrayBuffer();
                    const ctFicha = respFicha.headers.get('content-type') || '';
                    const htmlFicha = new TextDecoder(/utf-8/i.test(ctFicha) ? 'utf-8' : 'iso-8859-1').decode(bufFicha);
                    const docFicha = new DOMParser().parseFromString(htmlFicha, 'text/html');

                    const lerInputPreenchido = (seletor) => {
                        const els = docFicha.querySelectorAll(seletor);
                        for (const el of els) {
                            if (el.type === 'hidden') continue;
                            const v = (el.value || '').trim();
                            if (v && v !== '-') return v;
                        }
                        return '';
                    };

                    const lerPorRotuloFicha = (regexRotulo) => {
                        for (const td of docFicha.querySelectorAll('td, th, label')) {
                            const rot = limparRotulo(td.textContent);
                            if (rot && rot.length < 35 && regexRotulo.test(rot)) {
                                const alvoTd = td.nextElementSibling || td.parentElement;
                                const inp = alvoTd?.querySelector('input[type="text"], input:not([type="hidden"]):not([type="button"])');
                                if (inp && inp.value?.trim()) return inp.value.trim();
                                const sel = alvoTd?.querySelector('select');
                                if (sel && sel.selectedIndex >= 0) {
                                    const t = sel.options[sel.selectedIndex]?.text?.trim() || '';
                                    if (t && !/^--|^selecione/i.test(t)) return t;
                                }
                            }
                        }
                        return '';
                    };

                    if (!maeAchada) {
                        const mCand = lerInputPreenchido('#nomeMae, input[name="nomeMae"], input[name="nomeMaePaciente"], input[name*="Mae" i]') ||
                            lerPorRotuloFicha(/^(mae|nome\s*da\s*mae|nome\s*mae)$/);
                        if (ehNomeFiliacaoValido(mCand)) maeAchada = mCand.toUpperCase();
                    }
                    if (!paiAchado) {
                        const pCand = lerInputPreenchido('#nomePai, input[name="nomePai"], input[name="nomePaiPaciente"], input[name*="Pai" i]') ||
                            lerPorRotuloFicha(/^(pai|nome\s*do\s*pai|nome\s*pai)$/);
                        if (ehNomeFiliacaoValido(pCand)) paiAchado = pCand.toUpperCase();
                    }
                    if (!respAchado) {
                        const rCand = lerInputPreenchido('#nomeResponsavel, input[name="nomeResponsavel"], input[name*="Responsavel" i]') ||
                            lerPorRotuloFicha(/^(responsavel|nome\s*do\s*responsavel)$/);
                        if (ehNomeFiliacaoValido(rCand) && !/^\d/.test(rCand)) respAchado = rCand.toUpperCase();
                    }
                    if (!cpfRespAchado) {
                        const cResp = lerInputPreenchido('#cpfResponsavel, input[name="cpfResponsavel"], input[name*="cpfResponsavel" i]');
                        if (cResp && cResp.replace(/\D/g, '').length === 11) cpfRespAchado = formatarCpfMascara(cResp);
                    }

                    if (!rgAchado) {
                        rgAchado = lerInputPreenchido('#rg, #numRg, #numeroRg, #rgNumero, input[name="rg" i], input[name="numRg" i], input[name="numeroRg" i], input[name*="identidade" i]') ||
                            lerPorRotuloFicha(/^(rg|n\s*rg|no\s*rg|numero\s*do\s*rg|identidade|carteira\s*de\s*identidade)$/);
                    }
                    if (!cpfAchado) cpfAchado = lerInputPreenchido('#cpf, input[name="cpf"], input[name="numCpf"]');
                    if (!nascAchado) nascAchado = lerInputPreenchido('input[name*="dataNascimento" i], #dataNascimento');

                    const lerValorExato = (seletor) => {
                        const el = docFicha.querySelector(seletor);
                        if (!el) return '';
                        if (el.tagName === 'SELECT') {
                            const txt = el.selectedIndex >= 0 ? (el.options[el.selectedIndex]?.text?.trim() || '') : '';
                            return (!el.value || /^--|^selecione|^todos/i.test(txt)) ? '' : txt;
                        }
                        return (el.value || '').trim();
                    };

                    const logrRes = lerValorExato('#logradouroResidencial, [name="logradouroResidencial"]');
                    const numRes = lerValorExato('#numeroLogradouroResidencial, [name="numeroLogradouroResidencial"]');
                    const complRes = lerValorExato('#complementoResidencial, [name="complementoResidencial"]');
                    const bairroRes = lerValorExato('#bairroResidencial, [name="bairroResidencial"]');
                    const munRes = lerValorExato('#codigoMunicipioResidencial, [name="codigoMunicipioResidencial"]');

                    if (logrRes) logrAchado = logrRes;
                    if (numRes) numAchado = numRes;
                    complAchado = complRes;
                    if (bairroRes) bairroAchado = bairroRes;
                    if (munRes) cidadeAchada = munRes.replace(/\s*-\s*[A-Z]{2}$/i, '').trim();

                    if (!telAchado) {
                        const listaTels = [];
                        docFicha.querySelectorAll('input[name*="telefone" i], input[name*="celular" i], input[name*="fone" i]').forEach(inp => {
                            const v = (inp.value || '').trim();
                            if (v && v.replace(/\D/g, '').length >= 8) {
                                const trPai = inp.closest('tr, td, div');
                                const dddInp = trPai?.querySelector('input[name*="ddd" i]');
                                const ddd = dddInp?.value?.replace(/\D/g, '') || '';
                                const formatado = (ddd && !v.includes('(')) ? `(${ddd}) ${v}` : v;
                                if (!listaTels.includes(formatado)) listaTels.push(formatado);
                            }
                        });
                        if (listaTels.length === 0) {
                            const mTelsFicha = (docFicha.body?.innerText || '').match(/\(?\d{2}\)?\s*\d{4,5}-\d{4}/g);
                            if (mTelsFicha) listaTels.push(...Array.from(new Set(mTelsFicha.map(t => t.trim()))));
                        }
                        telAchado = listaTels.slice(0, 2).join(' / ');
                    }
                }
            } catch (e) {}
        }

        let ruaCompleta = logrAchado;
        if (tipoLogrAchado && logrAchado && !normalizarTexto(logrAchado).startsWith(normalizarTexto(tipoLogrAchado))) {
            ruaCompleta = `${tipoLogrAchado} ${logrAchado}`.trim();
        }
        if (ruaCompleta && numAchado) ruaCompleta += `, ${numAchado}`;
        if (ruaCompleta && complAchado) ruaCompleta += ` (${complAchado})`;

        const partesEndereco = [ruaCompleta, bairroAchado, cidadeAchada].map(s => String(s || '').trim()).filter(Boolean);
        const enderecoCompleto = partesEndereco.join(' — ');

        const resultado = {
            rg: rgAchado,
            cpf: cpfAchado,
            dataNascimento: nascAchado,
            telefone: telAchado,
            logradouro: ruaCompleta,
            numero: numAchado,
            complemento: complAchado,
            bairro: bairroAchado,
            cidade: cidadeAchada,
            enderecoCompleto,
            nomeMae: maeAchada,
            nomePai: paiAchado,
            nomeResponsavel: respAchado,
            cpfResponsavel: cpfRespAchado
        };

        if (rgAchado || cpfAchado || nascAchado || telAchado || ruaCompleta || bairroAchado || cidadeAchada || maeAchada || paiAchado) {
            localStorage.setItem(chaveCache, serializarJsonImune(resultado));
        }
        return resultado;
    }

    function calcularIntervaloHoraComparecimento(codPaciente, horaPreferencial = '') {
        const prontLimpo = String(codPaciente || '').replace(/\D/g, '');
        const horaAgenda = String(horaPreferencial || '').trim() ||
              (prontLimpo ? sessionStorage.getItem(`gsus_hora_atendimento_clicado_${prontLimpo}`) : '');

        let hIni = 0;
        let mIni = 0;
        if (horaAgenda && /^\d{1,2}:\d{2}/.test(horaAgenda)) {
            const partes = horaAgenda.split(':').map(Number);
            hIni = partes[0];
            mIni = partes[1];
        } else {
            const agora = new Date();
            hIni = agora.getHours();
            mIni = agora.getMinutes() >= 30 ? 30 : 0;
        }

        const totalMinFim = hIni * 60 + mIni + 60; // 1 hora exata (ex: 15:00 -> 16:00)
        const hFim = Math.floor(totalMinFim / 60) % 24;
        const mFim = totalMinFim % 60;

        return {
            horaInicial: `${String(hIni).padStart(2, '0')}:${String(mIni).padStart(2, '0')}`,
            horaFinal: `${String(hFim).padStart(2, '0')}:${String(mFim).padStart(2, '0')}`
        };
    }

    function inferirInstituicaoCurtaPaciente(codPaciente) {
        const prontLimpo = String(codPaciente || '').replace(/\D/g, '');
        if (!prontLimpo) return '';

        try {
            const adm = JSON.parse(localStorage.getItem(`gsus_admissao_servidor_${prontLimpo}`) || 'null');
            if (adm && adm.forca) {
                const f = adm.forca.toUpperCase();
                if (f.includes('PMPR') || f.includes('POLÍCIA MILITAR')) return 'PMPR';
                if (f.includes('BMPR') || f.includes('BOMBEIRO')) return 'BMPR';
                if (f.includes('QPPC') || f.includes('POLÍCIA CIVIL')) return 'PCPR';
                if (f.includes('QPPP') || f.includes('POLÍCIA PENAL')) return 'Polícia Penal (DEPPEN)';
                if (f.includes('QPPO') || f.includes('PERITO')) return 'Polícia Científica';
                if (f.includes('QPPE')) return 'SESP / QPPE';
                return adm.forca;
            }
        } catch (e) {}

        try {
            const prot = JSON.parse(sessionStorage.getItem('gsus_copia_protocolo') || 'null');
            if (prot && (!prot.codPaciente || prot.codPaciente === prontLimpo) && prot.campos) {
                const bruto = (
                    prot.campos['tipo de usuario']?.valor ||
                    prot.campos['instituicao do titular do dependente']?.valor ||
                    ''
                ).trim();
                if (bruto) return bruto;
            }
        } catch (e) {}

        return '';
    }

    // =========================================================================
    // PROTOCOLOS E DOCUMENTOS PERSONALIZADOS (364, 363, 19, 12, 361)
    // =========================================================================
    const formProtocolo = document.forms['preencherFormularioPersonalizadoForm'];
    const isListaProtocolos = formProtocolo && !document.getElementById('codFormularioPersonalizado');

    function normalizarTipoProtocolo(tipo) {
        const t = String(tipo || '');
        if (['19', '12', '361'].includes(t)) return t;
        return (t === '363' || t === '358' || t === 'dependente') ? 'dependente' : 'servidor';
    }

    function encontrarLinkProtocoloNaTabela(tipoNorm) {
        // Se for um código direto de documento (19 = Declaração, 12 = Encaminhamento, 361 = Porte de Arma)
        if (/^\d+$/.test(tipoNorm)) {
            const divIcone = document.getElementById(`${tipoNorm}_iconePreencher`);
            if (divIcone) {
                const link = divIcone.querySelector('a');
                if (link) return link;
            }
            const linkDireto = document.querySelector(`a[href*="codFormularioPersonalizado=${tipoNorm}"]`);
            if (linkDireto) return linkDireto;
            return null;
        }

        const codigosPreferidos = tipoNorm === 'dependente' ? ['363', '358'] : ['364', '357'];
        for (const cod of codigosPreferidos) {
            const divIcone = document.getElementById(`${cod}_iconePreencher`);
            if (divIcone) {
                const link = divIcone.querySelector('a');
                if (link) return link;
            }
        }

        const termoBusca = tipoNorm === 'dependente'
        ? 'ficha de atendimento obrigatoria - dependente'
        : 'ficha de atendimento obrigatoria - servidor';

        const divsDesc = Array.from(document.querySelectorAll('#list_tabela div[id$="_descricao"]'));
        const divMatch = divsDesc.find(d => normalizarTexto(d.textContent).includes(termoBusca));
        if (divMatch) {
            const tr = divMatch.closest('tr');
            const link = tr ? tr.querySelector('div[id$="_iconePreencher"] a, a[href*="carregarInterfacePreencherFormulario"]') : null;
            if (link) return link;
        }

        return null;
    }

    function abrirFormularioProtocoloPorTipo(tipoOuId) {
        const tipoNorm = normalizarTipoProtocolo(tipoOuId);
        const codPacAtual = String(win.codPacienteDTO || '');
        if (codPacAtual && (tipoNorm === 'servidor' || tipoNorm === 'dependente')) {
            localStorage.setItem(`gsus_tipo_protocolo_paciente_${codPacAtual}`, tipoNorm);
        }

        const selEas = document.querySelector('select[name="apenasEasUtilizacaoLogada"]');
        if (selEas && selEas.value !== '') {
            selEas.value = '';
            selEas.dispatchEvent(new Event('change', { bubbles: true }));
        }

        if (typeof win.botaoPesquisarFormularioPersonalizado === 'function') {
            win.botaoPesquisarFormularioPersonalizado();
        } else {
            const btnPesq = Array.from(document.querySelectorAll('input[type="button"], input[type="submit"], button'))
            .find(b => normalizarTexto(b.value || b.textContent) === 'pesquisar');
            if (btnPesq) btnPesq.click();
        }

        let tent = 0;
        const waitLista = setInterval(() => {
            tent++;
            const linkAlvo = encontrarLinkProtocoloNaTabela(tipoNorm);
            if (linkAlvo) {
                clearInterval(waitLista);
                linkAlvo.click();
            } else if (tent > 45) {
                clearInterval(waitLista);
            }
        }, 300);
    }

    function navegarParaDocumentoPersonalizado(codDoc) {
        sessionStorage.setItem('gsus_doc_personalizado_alvo', String(codDoc));
        if (isListaProtocolos) {
            sessionStorage.removeItem('gsus_doc_personalizado_alvo');
            abrirFormularioProtocoloPorTipo(String(codDoc));
            return;
        }
        if (typeof win.preencherFormularioPersonalizado === 'function') {
            win.preencherFormularioPersonalizado();
            return;
        }
        const linkMenuProt = Array.from(document.querySelectorAll('a[href*="preencherFormularioPersonalizado"]'))[0];
        if (linkMenuProt) {
            linkMenuProt.click();
        } else {
            window.location.href = `/gsus-integrado/preencherFormularioPersonalizado.do?action=iniciarProcesso${win.registrarAtendimentoDTO || ''}`;
        }
    }

    if (isListaProtocolos) {
        const docAlvoSolicitado = sessionStorage.getItem('gsus_doc_personalizado_alvo');
        if (docAlvoSolicitado) {
            sessionStorage.removeItem('gsus_doc_personalizado_alvo');
            setTimeout(() => abrirFormularioProtocoloPorTipo(docAlvoSolicitado), 300);
        } else {
            const codPacLista = String(win.codPacienteDTO || document.getElementById('codPaciente')?.value || '');
            const controleId = String(win.codControleAtendimentoDTO || codPacLista || 'geral');
            const rawProt = sessionStorage.getItem('gsus_copia_protocolo');
            const tipoSalvoRaw = codPacLista ? localStorage.getItem(`gsus_tipo_protocolo_paciente_${codPacLista}`) : null;
            const tipoSalvoNorm = tipoSalvoRaw ? normalizarTipoProtocolo(tipoSalvoRaw) : null;
            const chaveAutoAbriu = `gsus_auto_prot_abriu_${controleId}`;

            if (!sessionStorage.getItem(chaveAutoAbriu)) {
                let tipoAlvo = tipoSalvoNorm || 'servidor';

                if (rawProt) {
                    try {
                        const dadosProt = JSON.parse(rawProt);
                        if (!dadosProt.codPaciente || !codPacLista || dadosProt.codPaciente === codPacLista) {
                            tipoAlvo = dadosProt.isDependente ? 'dependente' : (tipoSalvoNorm || 'servidor');
                        }
                    } catch (e) {}
                }

                sessionStorage.setItem(chaveAutoAbriu, '1');
                setTimeout(() => abrirFormularioProtocoloPorTipo(tipoAlvo), 350);
            }
        }
    }

    // Auto-preenchimento específico dos 3 documentos (19 = Declaração, 12 = Encaminhamento, 361 = Porte de Arma)
    async function preencherDocumentoPersonalizadoEspecifico(codForm, painelTopo) {
        const codPacAtual = String(win.codPacienteDTO || '');

        const setInputByName = (nameAttr, valor) => {
            const inp = document.querySelector(`form[name="preencherFormularioPersonalizadoForm"] input[name="${nameAttr}"]`);
            if (inp && valor !== undefined && valor !== null && String(valor).trim() !== '') {
                inp.value = String(valor).trim();
                inp.dispatchEvent(new Event('input', { bubbles: true }));
                inp.dispatchEvent(new Event('change', { bubbles: true }));
                return true;
            }
            return false;
        };

        const adicionarBadgeCompacto = (texto) => {
            if (!painelTopo) return;
            const badge = document.createElement('span');
            badge.className = 'gsus-ctrl-prot';
            badge.style.cssText = 'display:inline-flex;align-items:center;padding:4px 7px;background:#e8f6ee;border:1px solid #1b7a46;color:#155d35;border-radius:5px;font-size:11px;font-weight:bold;white-space:nowrap;line-height:1.2;';
            badge.innerText = texto;
            painelTopo.appendChild(badge);
        };

        // 1. DECLARAÇÃO DE COMPARECIMENTO (cod = 19)
        if (codForm === '19') {
            let qtd = 0;
            const inst = inferirInstituicaoCurtaPaciente(codPacAtual);
            if (inst && setInputByName('157', inst)) qtd++;

            const horas = calcularIntervaloHoraComparecimento(codPacAtual);
            if (setInputByName('159', horas.horaInicial)) qtd++;
            if (setInputByName('160', horas.horaFinal)) qtd++;

            const docs = await obterDocumentosPessoaisPacienteGSUS(codPacAtual);
            if (docs.rg && setInputByName('155', docs.rg)) qtd++;
            if (docs.cpf && setInputByName('156', docs.cpf)) qtd++;

            if (qtd > 0) adicionarBadgeCompacto(`✅ Decl. (${qtd})`);
            return true;
        }

        // 2. ENCAMINHAMENTO (cod = 12)
        if (codForm === '12') {
            let qtd = 0;
            const docs = await obterDocumentosPessoaisPacienteGSUS(codPacAtual);
            if (docs.rg && setInputByName('86', docs.rg)) qtd++;
            if (docs.cpf && setInputByName('87', docs.cpf)) qtd++;

            const espSalva = localStorage.getItem('gsus_ultima_especialidade_encaminhamento') || 'Psiquiatria';
            if (setInputByName('88', espSalva)) qtd++;

            // Adiciona botões rápidos de especialidade logo abaixo do input name="88"
            const inpEsp = document.querySelector('form[name="preencherFormularioPersonalizadoForm"] input[name="88"]');
            if (inpEsp && !inpEsp.parentElement.querySelector('.gsus-atalhos-esp')) {
                const wrapEsp = document.createElement('div');
                wrapEsp.className = 'gsus-atalhos-esp';
                wrapEsp.style.cssText = 'display:flex; flex-wrap:wrap; gap:4px; margin-top:5px;';
                ['Psiquiatria', 'Clínica Médica', 'Neurologia', 'Serviço Social', 'Nutrição', 'Fisioterapia'].forEach(esp => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.innerText = esp;
                    b.style.cssText = 'padding:2px 8px; font-size:11px; border:1px solid #165C9F; background:#eef5fc; color:#165C9F; border-radius:12px; cursor:pointer; font-weight:bold;';
                    b.onclick = () => {
                        setInputByName('88', esp);
                        localStorage.setItem('gsus_ultima_especialidade_encaminhamento', esp);
                    };
                    wrapEsp.appendChild(b);
                });
                inpEsp.parentElement.appendChild(wrapEsp);
                inpEsp.addEventListener('change', () => {
                    if (inpEsp.value.trim()) {
                        localStorage.setItem('gsus_ultima_especialidade_encaminhamento', inpEsp.value.trim());
                    }
                });
            }

            if (qtd > 0) adicionarBadgeCompacto(`✅ Encam. (${qtd})`);
            return true;
        }

        // 3. PORTE DE ARMA (cod = 361)
        if (codForm === '361') {
            let qtd = 0;
            const nomeProfissional = detectarUsuarioLogadoTopo();
            if (nomeProfissional && setInputByName('16002', nomeProfissional)) qtd++;
            if (setInputByName('16003', 'Restrição do manuseio de arma de fogo')) qtd++;
            if (setInputByName('16004', '001/2022 do CFP')) qtd++;

            if (qtd > 0) adicionarBadgeCompacto(`✅ Porte (${qtd}/3)`);
            return true;
        }

        return false;
    }

    // =========================================================================
    // PROTOCOLO SELECIONADO (357 / 358): AUTO-PREENCHER CAMPOS + IDADE REAL + TEMPO SERVIÇO
    // =========================================================================
    function preencherCampoUnicoProtocolo(labelAlvoNorm, valorStr, textoCompStr) {
        const linhas = document.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] tr');
        for (const tr of linhas) {
            const tdLabel = tr.querySelector('td.form_label_left');
            if (!tdLabel) continue;
            let labelNorm = normalizarTexto(tdLabel.textContent);
            if (labelNorm === 'fihos') labelNorm = 'filhos';
            if (labelNorm !== labelAlvoNorm) continue;

            const valorAlvoNorm = normalizarTexto(valorStr);

            const sel = tr.querySelector('select');
            if (sel) {
                const opt = Array.from(sel.options).find(o => normalizarTexto(o.textContent) === valorAlvoNorm) ||
                      Array.from(sel.options).find(o => normalizarTexto(o.textContent).includes(valorAlvoNorm) && valorAlvoNorm.length > 2);
                if (opt) {
                    sel.value = opt.value;
                    sel.dispatchEvent(new Event('change', { bubbles: true }));
                    return true;
                }
            }

            const inpText = tr.querySelector('input[type="text"], textarea');
            if (inpText && !inpText.id.startsWith('textoComplementar')) {
                inpText.value = valorStr;
                inpText.dispatchEvent(new Event('change', { bubbles: true }));
                return true;
            }

            if (textoCompStr) {
                const proxTr = tr.nextElementSibling;
                if (proxTr && proxTr.id && proxTr.id.startsWith('linhaTextoComplementar')) {
                    const taComp = proxTr.querySelector('textarea');
                    if (taComp) {
                        taComp.value = textoCompStr;
                        taComp.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
            }
        }
        return false;
    }

    async function resolverTempoServicoServidor(codPaciente, nomeServidor, forcarNovaBusca = false, permitirPrompt = true) {
        const chaveCache = `gsus_admissao_servidor_${codPaciente}`;
        let infoSalva = null;

        if (!forcarNovaBusca && codPaciente) {
            try {
                infoSalva = JSON.parse(localStorage.getItem(chaveCache) || 'null');
            } catch (e) {}
        }

        if (infoSalva && infoSalva.dataInicio) {
            const cacheIncompletoPortal = infoSalva.fonte === 'transparencia_pr' && !infoSalva.forca && !infoSalva.cargo;
            if (!cacheIncompletoPortal) {
                const anos = calcularAnosCompletosDesde(infoSalva.dataInicio, infoSalva.dataFim || null);
                if (anos !== null) {
                    preencherCampoUnicoProtocolo('tempo de servico (em anos)', String(anos));
                    const sufixoData = infoSalva.dataFim
                    ? `${infoSalva.dataInicio} até ${infoSalva.dataFim} • Aposentado`
                        : infoSalva.dataInicio;
                    return {
                        anos,
                        forca: infoSalva.forca || '',
                        cargo: infoSalva.cargo || '',
                        ehAposentado: Boolean(infoSalva.ehAposentado),
                        origem: `cache (${sufixoData})`
                    };
                }
            }
        }

        const dadosPortal = await consultarAdmissaoTransparenciaPR(nomeServidor);
        if (dadosPortal && dadosPortal.dataInicio) {
            if (codPaciente) {
                localStorage.setItem(chaveCache, serializarJsonImune({
                    dataInicio: dadosPortal.dataInicio,
                    dataFim: dadosPortal.dataFim || null,
                    ehAposentado: Boolean(dadosPortal.ehAposentado),
                    forca: dadosPortal.forca || dadosPortal.orgao || '',
                    cargo: dadosPortal.cargo || dadosPortal.posto || '',
                    fonte: 'transparencia_pr'
                }));
            }
            const anos = calcularAnosCompletosDesde(dadosPortal.dataInicio, dadosPortal.dataFim || null);
            if (anos !== null) {
                preencherCampoUnicoProtocolo('tempo de servico (em anos)', String(anos));
                const sufixoPortal = dadosPortal.dataFim
                ? `${dadosPortal.dataInicio} até ${dadosPortal.dataFim}${dadosPortal.ehAposentado ? ' • Aposentado' : ''}`
                    : dadosPortal.dataInicio;
                return {
                    anos,
                    forca: dadosPortal.forca || dadosPortal.orgao || '',
                    cargo: dadosPortal.cargo || dadosPortal.posto || '',
                    ehAposentado: Boolean(dadosPortal.ehAposentado),
                    origem: `Transparência PR (${sufixoPortal})`
                };
            }
        }

        if (!permitirPrompt) return null;

        const respUsuario = prompt(
            `⏳ Não encontrei "${nomeServidor}" automaticamente no Portal da Transparência PR.\n\n` +
            `• Se ATIVO: informe o ANO DE ADMISSÃO (ex: 2014) ou a data (DD/MM/AAAA).\n` +
            `• Se APOSENTADO: informe entrada e saída (ex: 1992-2021 ou 01/03/1992 a 15/08/2021).\n` +
            `(Ficará salvo neste computador para os próximos atendimentos)`
        );

        if (respUsuario && respUsuario.trim()) {
            const limpo = respUsuario.trim();
            let dataNormalizada = null;
            let dataFimNormalizada = null;

            const mIntDatas = limpo.match(/^(\d{2}\/\d{2}\/\d{4})\s*(?:a|ate|até|-)\s*(\d{2}\/\d{2}\/\d{4})$/i);
            const mIntAnos = limpo.match(/^(\d{4})\s*(?:a|ate|até|-)\s*(\d{4})$/i);

            if (mIntDatas) {
                dataNormalizada = mIntDatas[1];
                dataFimNormalizada = mIntDatas[2];
            } else if (mIntAnos) {
                dataNormalizada = `01/01/${mIntAnos[1]}`;
                dataFimNormalizada = `01/01/${mIntAnos[2]}`;
            } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(limpo)) {
                dataNormalizada = limpo;
            } else if (/^\d{4}$/.test(limpo)) {
                dataNormalizada = `01/01/${limpo}`;
            }

            if (dataNormalizada) {
                if (codPaciente) {
                    localStorage.setItem(chaveCache, serializarJsonImune({
                        dataInicio: dataNormalizada,
                        dataFim: dataFimNormalizada,
                        forca: '',
                        cargo: '',
                        fonte: 'manual'
                    }));
                }
                const anos = calcularAnosCompletosDesde(dataNormalizada, dataFimNormalizada);
                if (anos !== null) {
                    preencherCampoUnicoProtocolo('tempo de servico (em anos)', String(anos));
                    return { anos, forca: '', cargo: '', ehAposentado: Boolean(dataFimNormalizada), origem: `salvo (${limpo})` };
                }
            }
        }

        return null;
    }

    function preencherFormularioProtocoloComDados(dadosProt) {
        if (!dadosProt || !dadosProt.campos) return 0;
        const campos = dadosProt.campos;
        let preenchidos = 0;

        const idadeReal = obterIdadeRealPaciente(dadosProt.dataNascimento);
        const idadeStr = idadeReal !== null ? (idadeReal > 90 ? 'Mais de 90' : String(idadeReal)) : null;

        const linhas = document.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] tr');
        linhas.forEach(tr => {
            const tdLabel = tr.querySelector('td.form_label_left');
            if (!tdLabel) return;

            let labelNorm = normalizarTexto(tdLabel.textContent);
            if (!labelNorm || labelNorm === 'texto complementar') return;

            if (labelNorm === 'fihos') labelNorm = 'filhos';
            if (labelNorm === 'tempo de servico (em anos)') return;

            let item = campos[labelNorm];
            if (!item && labelNorm === 'filhos' && campos['fihos']) {
                item = campos['fihos'];
            }
            if (!item && (labelNorm === 'comportamento suicida' || labelNorm === 'qual comportamento suicida')) {
                item = campos['comportamento suicida'] || campos['qual comportamento suicida'];
            }
            if (!item && labelNorm === 'modalidade' && campos['atendimento']) {
                item = campos['atendimento'];
            }
            if (labelNorm === 'atendimento' && tr.querySelector('input[type="radio"]')) {
                const textosRadios = Array.from(tr.querySelectorAll('td')).map(t => normalizarTexto(t.textContent));
                if (textosRadios.includes('presencial')) {
                    item = campos['atendimento'] || campos['forma'];
                }
            }

            if (labelNorm === 'idade' && idadeStr) {
                item = { valor: idadeStr, textoComp: '' };
            }

            if (!item || !item.valor) return;

            const valorAlvoNorm = normalizarTexto(item.valor);

            // 1. Campos <select>
            const sel = tr.querySelector('select');
            if (sel) {
                const opt = Array.from(sel.options).find(o => normalizarTexto(o.textContent) === valorAlvoNorm) ||
                      Array.from(sel.options).find(o => normalizarTexto(o.textContent).includes(valorAlvoNorm) && valorAlvoNorm.length > 2);
                if (opt) {
                    sel.value = opt.value;
                    sel.dispatchEvent(new Event('change', { bubbles: true }));
                    preenchidos++;
                }
            }

            // 2. Campos <input type="radio"> (usa .click() para atualizar o #hdn... do GSUS)
            const radios = tr.querySelectorAll('input[type="radio"]');
            if (radios.length > 0) {
                radios.forEach(radio => {
                    const tdRadio = radio.closest('td');
                    const tdTexto = tdRadio ? tdRadio.nextElementSibling : null;
                    const textoOpcao = tdTexto
                    ? normalizarTexto(tdTexto.textContent)
                    : normalizarTexto(radio.nextSibling?.textContent || radio.parentElement?.textContent || '');

                    if (textoOpcao === valorAlvoNorm) {
                        if (!radio.checked) {
                            radio.click();
                        }
                        if (!radio.checked) {
                            radio.checked = true;
                            radio.dispatchEvent(new Event('click', { bubbles: true }));
                            radio.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                        preenchidos++;
                    }
                });
            }

            // 3. Campos de texto livre
            const inpText = tr.querySelector('input[type="text"], textarea');
            if (inpText && !inpText.id.startsWith('textoComplementar')) {
                inpText.value = item.valor;
                inpText.dispatchEvent(new Event('change', { bubbles: true }));
                preenchidos++;
            }

            // 4. Texto complementar na linha seguinte
            if (item.textoComp) {
                const proxTr = tr.nextElementSibling;
                if (proxTr && proxTr.id && proxTr.id.startsWith('linhaTextoComplementar')) {
                    const taComp = proxTr.querySelector('textarea');
                    if (taComp) {
                        taComp.value = item.textoComp;
                        taComp.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
            }
        });

        return preenchidos;
    }

    // =========================================================================
    // PAINEL CENTRAL: AGENDA SEMANAL (NA TELA INICIAL DO GSUS)
    // =========================================================================
    const isPaginaInicial = document.body.innerText.includes('Seja bem-vindo ao sistema GSUS!');

    if (isPaginaInicial) {
        const conteudoOriginal = document.getElementById('conteudo');
        const wrapperOriginal = document.createElement('div');
        wrapperOriginal.style.display = 'none';
        while (conteudoOriginal.firstChild) {
            wrapperOriginal.appendChild(conteudoOriginal.firstChild);
        }
        conteudoOriginal.appendChild(wrapperOriginal);

        const app = document.createElement('div');
        app.id = 'gsus-agenda-central';
        app.style.cssText = `
            max-width: 1380px; margin: 12px auto; padding: 14px 16px;
            background: #f4f7fa; border-radius: 10px;
            font-family: 'Segoe UI', Arial, sans-serif; text-align: left;
            box-shadow: 0 2px 12px rgba(0,0,0,0.08);
        `;
        conteudoOriginal.appendChild(app);

        let exibindoTelaOriginal = false;
        const btnCabecalhoToggle = null;

        function alternarVisualizacaoInicial(forcarModoOriginal = null) {
            exibindoTelaOriginal = forcarModoOriginal !== null ? forcarModoOriginal : !exibindoTelaOriginal;
            if (exibindoTelaOriginal) {
                cancelarTransferencia();
                sairModoBloqueioLote();
                app.style.display = 'none';
                wrapperOriginal.style.display = 'block';
                if (btnCabecalhoToggle) {
                    btnCabecalhoToggle.innerText = '📅 Voltar para Agenda Central';
                    btnCabecalhoToggle.style.background = '#165C9F';
                }
            } else {
                wrapperOriginal.style.display = 'none';
                app.style.display = 'block';
                if (btnCabecalhoToggle) {
                    btnCabecalhoToggle.innerText = '🖥️ Tela Original GSUS';
                    btnCabecalhoToggle.style.background = '#5d6d7e';
                }
            }
        }

        const ticketMouse = document.createElement('div');
        ticketMouse.id = 'gsus-ticket-mouse';
        ticketMouse.style.cssText = `
            display: none; position: fixed; z-index: 100001; pointer-events: none;
            background: #7d3c98; color: #fff; padding: 8px 12px; border-radius: 8px;
            box-shadow: 0 6px 18px rgba(0,0,0,0.3); font-family: 'Segoe UI', Arial, sans-serif;
            font-size: 12px; max-width: 240px; border: 2px solid #fff;
        `;
        document.body.appendChild(ticketMouse);

        const profissionalInicial = detectarUsuarioLogadoTopo();
        let inicioSemanaAtual = getInicioSemana(new Date());
        let filtroMotivoBloqueio = '403'; // Padrão: Atividade Administrativa
        const FILTROS_STATUS_OPCOES = [
            { chave: 'livre',       rotulo: 'Livre',       cor: '#1e8449', padrao: true },
            { chave: 'bloqueado',   rotulo: 'Bloqueado',   cor: '#5d6d7e', padrao: false },
            { chave: 'agendado',    rotulo: 'Agendado',    cor: '#b06000', padrao: true },
            { chave: 'confirmado',  rotulo: 'Confirmado',  cor: '#137333', padrao: true },
            { chave: 'atendido',    rotulo: 'Atendido',    cor: '#174ea6', padrao: true },
            { chave: 'falta',       rotulo: 'Falta',       cor: '#a50e0e', padrao: true },
            { chave: 'cancelado',   rotulo: 'Cancelado',   cor: '#5f6368', padrao: false },
            { chave: 'transferido', rotulo: 'Transferido', cor: '#7d3c98', padrao: false }
        ];
        let filtrosVisiveis = {
            livre: true,
            bloqueado: false,
            agendado: true,
            confirmado: true,
            atendido: true,
            falta: true,
            cancelado: false,
            transferido: false
        };

        function classificarStatusAgendamentoFiltro(r) {
            const s = normalizarTexto(r?.situacao || '');
            if (s.includes('cancelad')) return 'cancelado';
            if (s.includes('transferid')) return 'transferido';
            if (isFaltaPaciente(r) || isMudancaData(r) || s.includes('nao atendido')) return 'falta';
            if (isPresencaConfirmada(r) || s.includes('presenca') || s.includes('confirmad')) return 'confirmado';
            if (s.includes('atendido') || s.includes('realizado')) return 'atendido';
            return 'agendado';
        }

        let profissionalAtivo = profissionalInicial;
        let idProfissionalAtivo = normalizarTexto(profissionalInicial) === normalizarTexto(CONFIG.nomeProfissionalPadrao)
            ? CONFIG.idProfissional
            : null;
        let menuProfAberto = false;
        let cacheProfissionaisPorMes = new Map();
        let listaProfissionaisMesAtual = [profissionalInicial];
        let carregandoProfissionaisMes = false;
        let transferenciaAtiva = null;
        let modoBloqueioLote = false;
        let ofertasSelecionadasBloqueio = new Map();
        let registrosSemanaCache = [];
        let ofertasSemanaCache = [];
        let motivosBloqueioCache = new Map();

        function isModoLocalTodos() {
            return profissionalAtivo === CONFIG.nomeLocalTodos;
        }

        document.addEventListener('mousemove', (e) => {
            if (!transferenciaAtiva) return;
            ticketMouse.style.left = (e.clientX + 16) + 'px';
            ticketMouse.style.top = (e.clientY + 16) + 'px';
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (menuProfAberto) {
                    menuProfAberto = false;
                    renderizarSeletorProfissional();
                }
                if (transferenciaAtiva) cancelarTransferencia();
                if (modoBloqueioLote && !document.getElementById('gsus-modal-recorrencia')) sairModoBloqueioLote();
            }
        });

        document.addEventListener('click', (e) => {
            if (menuProfAberto && !e.target.closest('#wrap-seletor-profissional')) {
                menuProfAberto = false;
                renderizarSeletorProfissional();
            }
        });

        function entrarModoBloqueioLote() {
            if (isModoLocalTodos()) {
                alert('Selecione um profissional específico antes de usar o Bloqueio em Lote.');
                return;
            }
            cancelarTransferencia();
            modoBloqueioLote = true;
            ofertasSelecionadasBloqueio.clear();
            desenharGradeComCache();
        }

        function sairModoBloqueioLote() {
            modoBloqueioLote = false;
            ofertasSelecionadasBloqueio.clear();
            desenharGradeComCache();
        }

        async function abrirModalRecorrenciaSemanas(ofertasBase, tituloReferencia) {
            if (!ofertasBase || ofertasBase.length === 0) return;

            const existente = document.getElementById('gsus-modal-recorrencia');
            if (existente) existente.remove();

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-recorrencia';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: rgba(0,0,0,0.48);
                z-index: 100004; display: flex; align-items: center; justify-content: center;
            `;

            const modal = document.createElement('div');
            modal.style.cssText = `
                background: #fff; border-radius: 10px; width: 470px; max-width: 94%; max-height: 85vh;
                display: flex; flex-direction: column; padding: 18px;
                box-shadow: 0 12px 32px rgba(0,0,0,0.28); font-family: 'Segoe UI', Arial, sans-serif;
            `;

            modal.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:start; border-bottom:1px solid #eee; padding-bottom:10px; margin-bottom:12px;">
                    <div>
                        <div style="font-size:15px; font-weight:bold; color:#2c3e50;">🔁 Repetir Bloqueio nas Próximas Semanas?</div>
                        <div style="font-size:12px; color:#555; margin-top:3px;">Referência: <b>${tituloReferencia}</b></div>
                    </div>
                    <button id="fechar-modal-rec" style="border:none; background:none; font-size:18px; cursor:pointer; color:#777;">✕</button>
                </div>
                <div id="corpo-modal-rec" style="flex:1; overflow-y:auto; font-size:12px; color:#333;">
                    <div style="text-align:center; padding:28px 10px; color:#165C9F;">
                        ⏳ Verificando disponibilidade nas próximas ${CONFIG.semanasFuturasRecorrencia} semanas...
                    </div>
                </div>
                <div id="rodape-modal-rec" style="display:none; justify-content:space-between; align-items:center; gap:8px; margin-top:14px; padding-top:10px; border-top:1px solid #eee;">
                    <button id="btn-rec-so-este" style="padding:8px 12px; background:#eee; color:#333; border:1px solid #ccc; border-radius:6px; cursor:pointer; font-size:12px;">
                        Só esta semana
                    </button>
                    <button id="btn-rec-aplicar" style="padding:8px 16px; background:#27ae60; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12px;">
                        ✓ Marcar Selecionados
                    </button>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            const fechar = () => overlay.remove();
            overlay.onclick = (e) => { if (e.target === overlay) fechar(); };
            modal.querySelector('#fechar-modal-rec').onclick = fechar;
            modal.querySelector('#btn-rec-so-este').onclick = fechar;

            try {
                const primeiraDataBase = parseDataBR(ofertasBase[0].data);
                const dataIniBusca = formatarDataBR(adicionarDias(primeiraDataBase, 7));
                const dataFimBusca = formatarDataBR(adicionarDias(primeiraDataBase, CONFIG.semanasFuturasRecorrencia * 7));

                const idBuscaProf = idProfissionalAtivo || await buscarIdProfissionalPorNome(profissionalAtivo) || CONFIG.idProfissional;
                const ofertasFuturas = await buscarOfertasDaSemana(idBuscaProf, dataIniBusca, dataFimBusca, 40);

                const nomesDias = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
                const ocorrencias = [];

                for (let sem = 1; sem <= CONFIG.semanasFuturasRecorrencia; sem++) {
                    ofertasBase.forEach(base => {
                        const dtBase = parseDataBR(base.data);
                        const dtFutura = adicionarDias(dtBase, sem * 7);
                        const dataFuturaBR = formatarDataBR(dtFutura);
                        const diaNome = nomesDias[dtFutura.getDay()];

                        const ofertaEncontrada = ofertasFuturas.find(o =>
                                                                     o.data === dataFuturaBR && o.horaInicio === base.horaInicio
                                                                    );

                        ocorrencias.push({
                            semanaNum: sem,
                            diaNome,
                            dataBR: dataFuturaBR,
                            horaInicio: base.horaInicio,
                            oferta: ofertaEncontrada || null
                        });
                    });
                }

                const livresFuturas = ocorrencias.filter(oc => oc.oferta && oc.oferta.situacao.toLowerCase().includes('livre'));

                const corpo = modal.querySelector('#corpo-modal-rec');
                const rodape = modal.querySelector('#rodape-modal-rec');

                if (livresFuturas.length === 0) {
                    corpo.innerHTML = `<div style="text-align:center; padding:25px 10px; color:#666;">Nenhum horário livre equivalente encontrado nas próximas ${CONFIG.semanasFuturasRecorrencia} semanas.</div>`;
                    rodape.style.display = 'flex';
                    modal.querySelector('#btn-rec-aplicar').style.display = 'none';
                    return;
                }

                corpo.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="color:#555;">Marque as datas futuras que deseja incluir no bloqueio:</span>
                        <button id="btn-toggle-todas-rec" type="button" style="padding:3px 8px; font-size:11px; border:1px solid #165C9F; background:#eef5fc; color:#165C9F; border-radius:4px; cursor:pointer;">
                            Marcar todas livres (${livresFuturas.length})
                        </button>
                    </div>
                    <div id="lista-ocorrencias-rec" style="display:grid; gap:6px;"></div>
                `;

                const listaEl = corpo.querySelector('#lista-ocorrencias-rec');

                ocorrencias.forEach(oc => {
                    const isLivre = oc.oferta && oc.oferta.situacao.toLowerCase().includes('livre');
                    const jaMarcadoAntes = oc.oferta && ofertasSelecionadasBloqueio.has(oc.oferta.codOfertaHorario);
                    const statusTxt = !oc.oferta
                    ? 'Sem oferta aberta'
                    : isLivre
                    ? 'Livre'
                    : `🔒 ${oc.oferta.situacao}`;

                    const row = document.createElement('label');
                    row.style.cssText = `
                        display: flex; justify-content: space-between; align-items: center;
                        padding: 7px 10px; border-radius: 6px;
                        border: 1px solid ${isLivre ? '#b7e4c7' : '#e0e0e0'};
                        background: ${isLivre ? '#f4fbf7' : '#f7f7f7'};
                        opacity: ${isLivre ? '1' : '0.6'};
                        cursor: ${isLivre ? 'pointer' : 'not-allowed'};
                    `;

                    row.innerHTML = `
                        <span style="display:flex; align-items:center; gap:7px;">
                            <input type="checkbox" class="chk-rec-item" ${isLivre ? '' : 'disabled'} ${jaMarcadoAntes ? 'checked' : ''}>
                            <span><b>${oc.diaNome}</b> • ${oc.dataBR} às <b>${oc.horaInicio}</b></span>
                        </span>
                        <span style="font-size:11px; font-weight:bold; color:${isLivre ? '#1e8449' : '#777'};">${statusTxt}</span>
                    `;

                    if (isLivre) {
                        const chk = row.querySelector('.chk-rec-item');
                        chk.dataset.codOferta = oc.oferta.codOfertaHorario;
                        chk._ofertaObj = oc.oferta;
                    }

                    listaEl.appendChild(row);
                });

                const btnToggleTodas = corpo.querySelector('#btn-toggle-todas-rec');
                btnToggleTodas.onclick = () => {
                    const chks = Array.from(listaEl.querySelectorAll('.chk-rec-item:not(:disabled)'));
                    const todasMarcadas = chks.every(c => c.checked);
                    chks.forEach(c => { c.checked = !todasMarcadas; });
                    btnToggleTodas.innerText = !todasMarcadas
                        ? 'Desmarcar todas'
                    : `Marcar todas livres (${livresFuturas.length})`;
                };

                rodape.style.display = 'flex';
                modal.querySelector('#btn-rec-aplicar').onclick = () => {
                    const chks = Array.from(listaEl.querySelectorAll('.chk-rec-item:not(:disabled)'));
                    chks.forEach(c => {
                        if (c.checked && c._ofertaObj) {
                            ofertasSelecionadasBloqueio.set(c._ofertaObj.codOfertaHorario, c._ofertaObj);
                        } else if (!c.checked && c.dataset.codOferta) {
                            ofertasSelecionadasBloqueio.delete(c.dataset.codOferta);
                        }
                    });
                    fechar();
                    desenharGradeComCache();
                };
            } catch (err) {
                modal.querySelector('#corpo-modal-rec').innerHTML = `<div style="color:#c0392b; padding:15px;">Erro ao consultar próximas semanas.</div>`;
                modal.querySelector('#rodape-modal-rec').style.display = 'flex';
                modal.querySelector('#btn-rec-aplicar').style.display = 'none';
            }
        }

        function toggleOfertaBloqueioLote(of) {
            if (ofertasSelecionadasBloqueio.has(of.codOfertaHorario)) {
                ofertasSelecionadasBloqueio.delete(of.codOfertaHorario);
                desenharGradeComCache();
            } else {
                ofertasSelecionadasBloqueio.set(of.codOfertaHorario, of);
                desenharGradeComCache();
                abrirModalRecorrenciaSemanas([of], `${of.data} às ${of.horaInicio}`);
            }
        }

        async function iniciarTransferencia(ag) {
            sairModoBloqueioLote();
            transferenciaAtiva = ag;
            const avisoAdm = isPresencaConfirmada(ag) ? ' • ⚠️ Admissão será cancelada ao transferir' : '';
            ticketMouse.innerHTML = `
                <div style="font-weight:bold;">🔁 ${abreviarNome(ag.nome)}</div>
                <div style="font-size:10px; opacity:0.9; margin-top:2px;">Origem: ${ag.dataHora}${avisoAdm}</div>
                <div style="font-size:10px; color:#f9e79f; margin-top:3px;">Solte em um horário Livre ou Bloqueado (ESC cancela)</div>
            `;
            ticketMouse.style.display = 'block';

            if (ofertasSemanaCache.length === 0) {
                const dias = getDiasDaSemanaAtual();
                const grade = app.querySelector('#grade-semana');
                if (grade) grade.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:50px; color:#7d3c98; font-size:14px;">⏳ Carregando horários Livres e Bloqueados...</div>`;
                const idBuscaProf = isModoLocalTodos()
                ? ''
                : (idProfissionalAtivo || await buscarIdProfissionalPorNome(profissionalAtivo) || CONFIG.idProfissional);
                ofertasSemanaCache = await buscarOfertasDaSemana(idBuscaProf, dias[0].dataBR, dias[4].dataBR);
            }
            desenharGradeComCache();
        }

        function cancelarTransferencia() {
            transferenciaAtiva = null;
            ticketMouse.style.display = 'none';
            desenharGradeComCache();
        }

        async function finalizarSoltarTicket(ofertaDestino) {
            const ag = transferenciaAtiva;
            cancelarTransferencia();

            if (!ag || !ofertaDestino) return;

            const isBloqueadoUnico = (ofertaDestino.situacao || '').toLowerCase().includes('bloqueado');
            const estavaAdmitido = isPresencaConfirmada(ag);
            const motivoBloq = motivosBloqueioCache.get(ofertaDestino.codOfertaHorario) ||
                  motivosBloqueioCache.get(`DT_${ofertaDestino.data} ${ofertaDestino.horaInicio}`) || '';
            const infoProfDestino = ofertaDestino.profissional ? ` (${abreviarNome(ofertaDestino.profissional)})` : '';

            const existente = document.getElementById('gsus-modal-overlay');
            if (existente) existente.remove();

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-overlay';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: rgba(0,0,0,0.52);
                z-index: 100000; display: flex; align-items: center; justify-content: center;
            `;

            const modal = document.createElement('div');
            modal.style.cssText = `
                background: #fff; border-radius: 10px; width: 580px; max-width: 95%; max-height: 90vh;
                display: flex; flex-direction: column; overflow: hidden;
                box-shadow: 0 14px 36px rgba(0,0,0,0.32);
                font-family: 'Segoe UI', Arial, sans-serif; color: #222;
            `;

            modal.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:14px 18px; background:#7d3c98; color:#fff;">
                    <div>
                        <div style="font-size:15px; font-weight:bold;">🔁 Confirmar Transferência de Horário</div>
                        <div style="font-size:11.5px; opacity:0.93; margin-top:2px;">
                            <b>${ag.nome}</b> (Pront: ${ag.prontuario})
                        </div>
                    </div>
                    <button id="fechar-modal-transf" style="border:none; background:none; font-size:19px; cursor:pointer; color:#fff;">✕</button>
                </div>

                <div id="corpo-modal-transf" style="padding:16px 18px; overflow-y:auto; flex:1; font-size:12px;">
                    <div style="background:#f8f5fa; border:1px solid #d7bde2; border-radius:7px; padding:10px 12px; margin-bottom:12px; line-height:1.5;">
                        <div><b>Origem:</b> ${nomeDiaSemanaCurto(ag.data)} ${ag.data} às <b>${ag.hora.slice(0, 5)}</b></div>
                        <div><b>Destino:</b> ${nomeDiaSemanaCurto(ofertaDestino.data)} ${ofertaDestino.data} às <b>${ofertaDestino.horaInicio.slice(0, 5)}</b>${infoProfDestino}</div>
                        ${estavaAdmitido ? `<div style="color:#b9770e; font-weight:bold; margin-top:4px;">⚠️ Paciente com Presença Confirmada: a admissão será estornada automaticamente antes de transferir.</div>` : ''}
                        ${isBloqueadoUnico ? `<div style="color:#d35400; font-weight:bold; margin-top:4px;">🔒 Horário de destino Bloqueado${motivoBloq ? ` (${motivoBloq})` : ''}: será desbloqueado automaticamente.</div>` : ''}
                    </div>

                    <div style="font-weight:bold; color:#333; margin-bottom:8px;">Deseja aplicar esta transferência para:</div>

                    <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:12px;">
                        <label style="display:flex; align-items:flex-start; gap:8px; padding:10px 12px; border:1.5px solid #7d3c98; border-radius:7px; background:#faf5ff; cursor:pointer;">
                            <input type="radio" name="modo-transf-recorrencia" value="unico" checked style="margin-top:2px;">
                            <div>
                                <div style="font-weight:bold; color:#5b2c6f; font-size:12.5px;">Apenas este agendamento (${ofertaDestino.data})</div>
                                <div style="font-size:11px; color:#555;">Transfere somente esta sessão pontual, mantendo os próximos horários como estão.</div>
                            </div>
                        </label>

                        <label style="display:flex; align-items:flex-start; gap:8px; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:7px; background:#fff; cursor:pointer;">
                            <input type="radio" name="modo-transf-recorrencia" value="proximos" style="margin-top:2px;">
                            <div>
                                <div style="font-weight:bold; color:#165C9F; font-size:12.5px;">Este e os próximos agendamentos futuros</div>
                                <div style="font-size:11px; color:#555;">Localiza os próximos agendamentos deste paciente e transfere para o mesmo novo dia/horário (${nomeDiaSemanaCurto(ofertaDestino.data)} às ${ofertaDestino.horaInicio.slice(0, 5)}).</div>
                            </div>
                        </label>
                    </div>

                    <div id="painel-proximos-transf" style="display:none; border-top:1px solid #e2e8f0; padding-top:12px; margin-top:4px;"></div>

                    <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:14px; padding-top:10px; border-top:1px solid #eee;">
                        <button type="button" id="btn-cancelar-modal-transf" style="padding:8px 14px; background:#eee; color:#333; border:1px solid #ccc; border-radius:6px; cursor:pointer; font-size:12px;">Cancelar</button>
                        <button type="button" id="btn-executar-modal-transf" style="padding:9px 18px; background:#7d3c98; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12.5px;">
                            ✓ Confirmar Transferência (1 agendamento)
                        </button>
                    </div>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
            modal.querySelector('#fechar-modal-transf').onclick = () => overlay.remove();
            modal.querySelector('#btn-cancelar-modal-transf').onclick = () => overlay.remove();

            const radiosModo = modal.querySelectorAll('input[name="modo-transf-recorrencia"]');
            const painelProximos = modal.querySelector('#painel-proximos-transf');
            const btnExecutar = modal.querySelector('#btn-executar-modal-transf');

            let listaProximosMapeados = [];
            let jaBuscouProximos = false;

            const atualizarBotaoConfirmar = () => {
                const modo = modal.querySelector('input[name="modo-transf-recorrencia"]:checked')?.value || 'unico';
                if (modo === 'unico') {
                    btnExecutar.innerText = '✓ Confirmar Transferência (1 agendamento)';
                    btnExecutar.disabled = false;
                    btnExecutar.style.opacity = '1';
                } else {
                    const qtdMarcados = listaProximosMapeados.filter(x => x.selecionado && x.ofertaDestino).length;
                    const total = 1 + qtdMarcados;
                    btnExecutar.innerText = `✓ Confirmar Transferência (${total} agendamento${total > 1 ? 's' : ''})`;
                    btnExecutar.disabled = false;
                    btnExecutar.style.opacity = '1';
                }
            };

            const carregarProximosAgendamentos = async () => {
                if (jaBuscouProximos) {
                    atualizarBotaoConfirmar();
                    return;
                }
                jaBuscouProximos = true;
                painelProximos.innerHTML = `<div style="text-align:center; padding:18px; color:#165C9F;">⏳ Buscando próximos agendamentos de <b>${abreviarNome(ag.nome)}</b> e verificando vagas...</div>`;

                try {
                    const dtOrigemBase = parseDataBR(ag.data);
                    const dtDestinoBase = parseDataBR(ofertaDestino.data);
                    const diffDias = Math.round((dtDestinoBase - dtOrigemBase) / 86400000);
                    const horaDestino5 = ofertaDestino.horaInicio.slice(0, 5);
                    const horaOrigem5 = ag.hora.slice(0, 5);
                    const prontAlvo = String(ag.prontuario || '').replace(/\D/g, '');
                    const nomeAlvoNorm = normalizarTexto(ag.nome || '');
                    const profOrigemNorm = normalizarTexto(ag.profissional || '');
                    const profDestinoNorm = normalizarTexto(ofertaDestino.profissional || '');
                    const semanasBusca = Math.max(CONFIG.semanasFuturasRecorrencia || 8, 12);

                    let idBuscaProf = isModoLocalTodos()
                    ? (await buscarIdProfissionalPorNome(ag.profissional || '') || '')
                    : (idProfissionalAtivo || await buscarIdProfissionalPorNome(profissionalAtivo) || CONFIG.idProfissional);

                    // Divide a busca em blocos de 28 dias para não estourar o limite máximo de 30 dias do filtro do GSUS
                    const buscarEmBlocosMensais = async (dtInicio, totalDias, fnBusca) => {
                        const promessasBlocos = [];
                        for (let offset = 0; offset < totalDias; offset += 28) {
                            const iniBloco = formatarDataBR(adicionarDias(dtInicio, offset));
                            const fimBloco = formatarDataBR(adicionarDias(dtInicio, Math.min(offset + 27, totalDias)));
                            promessasBlocos.push(fnBusca(iniBloco, fimBloco));
                        }
                        const resultadosBlocos = await Promise.all(promessasBlocos);
                        return resultadosBlocos.flat();
                    };

                    const totalDiasBusca = semanasBusca * 7;
                    const dtInicioAgs = adicionarDias(dtOrigemBase, 1);
                    const dtInicioOfertas = adicionarDias(dtDestinoBase, 1);

                    const [agsFuturos, ofertasFuturas] = await Promise.all([
                        buscarEmBlocosMensais(dtInicioAgs, totalDiasBusca, (ini, fim) =>
                                              buscarSemanaCompleta(idBuscaProf, ini, fim)
                                             ),
                        buscarEmBlocosMensais(dtInicioOfertas, totalDiasBusca, (ini, fim) =>
                                              buscarOfertasDaSemana(idBuscaProf, ini, fim, 40)
                                             )
                    ]);

                    // Remove possíveis duplicados por codAgendamento e filtra pelo paciente
                    const mapaAgUnicos = new Map();
                    agsFuturos.forEach(a => {
                        const chave = a.codAgendamento || `${a.data}_${a.hora}_${a.prontuario}`;
                        if (!mapaAgUnicos.has(chave)) mapaAgUnicos.set(chave, a);
                    });

                    const futurosPaciente = Array.from(mapaAgUnicos.values())
                    .filter(a => {
                        if (String(a.codAgendamento) === String(ag.codAgendamento)) return false;

                        const prontA = String(a.prontuario || '').replace(/\D/g, '');
                        const mesmoPaciente = (prontAlvo && prontA === prontAlvo) ||
                              (nomeAlvoNorm && normalizarTexto(a.nome) === nomeAlvoNorm);
                        if (!mesmoPaciente) return false;

                        const s = (a.situacao || '').toLowerCase();
                        if (s.includes('cancelado') || s.includes('transferido') || s.includes('atendido') || s.includes('realizado')) return false;

                        if (profOrigemNorm && a.profissional && normalizarTexto(a.profissional) !== profOrigemNorm) return false;
                        return true;
                    })
                    .sort((a, b) => {
                        const [da, ma, aa] = a.data.split('/');
                        const [db, mb, ab] = b.data.split('/');
                        return `${aa}${ma}${da} ${a.hora}`.localeCompare(`${ab}${mb}${db} ${b.hora}`);
                    });

                    if (futurosPaciente.length === 0) {
                        painelProximos.innerHTML = `<div style="background:#f8fafc; border:1px solid #cbd5e1; color:#555; padding:10px; border-radius:6px; text-align:center;">Nenhum outro agendamento futuro encontrado para este paciente nas próximas ${semanasBusca} semanas. Apenas o agendamento atual será transferido.</div>`;
                        atualizarBotaoConfirmar();
                        return;
                    }

                    listaProximosMapeados = futurosPaciente.map(agFut => {
                        const dtFutOrig = parseDataBR(agFut.data);
                        const dtFutDest = adicionarDias(dtFutOrig, diffDias);
                        const dataDestBR = formatarDataBR(dtFutDest);

                        const compativelProf = (o) => {
                            if (!isModoLocalTodos()) return true;
                            if (!profDestinoNorm || !o.profissional) return true;
                            return normalizarTexto(o.profissional) === profDestinoNorm;
                        };

                        let ofMatch = ofertasFuturas.find(o => {
                            const s = (o.situacao || '').toLowerCase();
                            if (!s.includes('livre') && !s.includes('bloqueado')) return false;
                            if (!compativelProf(o)) return false;
                            return o.data === dataDestBR && o.horaInicio.startsWith(horaDestino5);
                        });

                        if (!ofMatch && !agFut.hora.startsWith(horaOrigem5)) {
                            ofMatch = ofertasFuturas.find(o => {
                                const s = (o.situacao || '').toLowerCase();
                                if (!s.includes('livre') && !s.includes('bloqueado')) return false;
                                if (!compativelProf(o)) return false;
                                return o.data === dataDestBR && o.horaInicio.startsWith(agFut.hora.slice(0, 5));
                            });
                        }

                        return {
                            agOrigem: agFut,
                            dataProjetadaBR: dataDestBR,
                            horaProjetada: horaDestino5,
                            ofertaDestino: ofMatch || null,
                            selecionado: Boolean(ofMatch)
                        };
                    });

                    const renderizarListaProximos = () => {
                        painelProximos.innerHTML = `
                            <div style="font-weight:bold; color:#165C9F; margin-bottom:6px;">
                                Próximos agendamentos encontrados (${listaProximosMapeados.length}):
                            </div>
                            <div style="max-height:190px; overflow-y:auto; display:flex; flex-direction:column; gap:5px;">
                                ${listaProximosMapeados.map((item, idx) => {
                            const of = item.ofertaDestino;
                            const isBloq = of && (of.situacao || '').toLowerCase().includes('bloqueado');
                            const badge = !of
                            ? `<span style="color:#c0392b; font-weight:bold;">⚠️ Indisponível (${item.dataProjetadaBR} ${item.horaProjetada})</span>`
                                        : isBloq
                            ? `<span style="color:#d35400; font-weight:bold;">🔒 Desbloq. + Transf. (${of.data} ${of.horaInicio.slice(0, 5)})</span>`
                                            : `<span style="color:#1e8449; font-weight:bold;">✅ Livre (${of.data} ${of.horaInicio.slice(0, 5)})</span>`;

                            return `
                                        <label style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 9px; border-radius:5px; border:1px solid ${of ? '#cbd5e1' : '#f5c6cb'}; background:${of ? '#f8fafc' : '#fff5f5'}; opacity:${of ? '1' : '0.75'}; cursor:${of ? 'pointer' : 'not-allowed'}; font-size:11px;">
                                            <span style="display:flex; align-items:center; gap:6px;">
                                                <input type="checkbox" class="chk-prox-transf" data-idx="${idx}" ${item.selecionado ? 'checked' : ''} ${!of ? 'disabled' : ''}>
                                                <span>De <b>${nomeDiaSemanaCurto(item.agOrigem.data)} ${item.agOrigem.data} ${item.agOrigem.hora.slice(0, 5)}</b></span>
                                            </span>
                                            ${badge}
                                        </label>
                                    `;
                        }).join('')}
                            </div>
                        `;

                        painelProximos.querySelectorAll('.chk-prox-transf').forEach(chk => {
                            chk.onchange = (e) => {
                                const idx = parseInt(e.target.dataset.idx, 10);
                                listaProximosMapeados[idx].selecionado = e.target.checked;
                                atualizarBotaoConfirmar();
                            };
                        });

                        atualizarBotaoConfirmar();
                    };

                    renderizarListaProximos();
                } catch (err) {
                    painelProximos.innerHTML = `<div style="color:#c0392b; padding:10px;">Erro ao consultar agendamentos futuros. Você ainda pode transferir o agendamento atual.</div>`;
                    atualizarBotaoConfirmar();
                }
            };

            radiosModo.forEach(r => {
                r.onchange = () => {
                    const isProximos = r.value === 'proximos' && r.checked;
                    painelProximos.style.display = isProximos ? 'block' : 'none';
                    radiosModo.forEach(rad => {
                        const lbl = rad.closest('label');
                        if (lbl) {
                            lbl.style.borderColor = rad.checked ? '#7d3c98' : '#cbd5e1';
                            lbl.style.background = rad.checked ? '#faf5ff' : '#fff';
                        }
                    });
                    if (isProximos) {
                        carregarProximosAgendamentos();
                    } else {
                        atualizarBotaoConfirmar();
                    }
                };
            });

            btnExecutar.onclick = async () => {
                const modo = modal.querySelector('input[name="modo-transf-recorrencia"]:checked')?.value || 'unico';
                const fila = [{ agOrigem: ag, ofertaDestino }];

                if (modo === 'proximos') {
                    listaProximosMapeados.forEach(item => {
                        if (item.selecionado && item.ofertaDestino) {
                            fila.push({ agOrigem: item.agOrigem, ofertaDestino: item.ofertaDestino });
                        }
                    });
                }

                const corpo = modal.querySelector('#corpo-modal-transf');
                let okCount = 0;
                const erros = [];

                for (let i = 0; i < fila.length; i++) {
                    const passo = fila[i];
                    corpo.innerHTML = `
                        <div style="text-align:center; padding:45px 15px; color:#7d3c98; font-size:13px;">
                            <div style="font-weight:bold; font-size:15px; margin-bottom:6px;">⏳ Transferindo ${i + 1} de ${fila.length}...</div>
                            <div>De <b>${passo.agOrigem.data} (${passo.agOrigem.hora.slice(0, 5)})</b> → para <b>${passo.ofertaDestino.data} (${passo.ofertaDestino.horaInicio.slice(0, 5)})</b></div>
                        </div>
                    `;
                    try {
                        await executarTransferenciaReal(passo.agOrigem, passo.ofertaDestino);
                        okCount++;
                    } catch (err) {
                        erros.push(`• ${passo.agOrigem.data} → ${passo.ofertaDestino.data} ${passo.ofertaDestino.horaInicio.slice(0, 5)}: ${err.message}`);
                    }
                }

                overlay.remove();

                if (fila.length === 1) {
                    if (okCount === 1) {
                        alert(`✅ Transferência concluída com sucesso para ${ofertaDestino.data} às ${ofertaDestino.horaInicio}!`);
                    } else {
                        alert(`❌ Aviso do GSUS na transferência:\n\n${erros.join('\n')}`);
                    }
                } else {
                    let msgFinal = `✅ Transferência em série concluída!\n\nTransferidos com sucesso: ${okCount} de ${fila.length}.`;
                    if (erros.length > 0) {
                        msgFinal += `\n\n⚠️ Não concluídos (${erros.length}):\n${erros.join('\n')}`;
                    }
                    alert(msgFinal);
                }

                renderizarAgenda();
            };
        }

        function estiloStatus(ag) {
            if (isFaltaPaciente(ag)) {
                return { bg: '#fdecea', border: '#d93025', text: '#a50e0e' };
            }
            if (isMudancaData(ag)) {
                return { bg: '#fff5f5', border: '#e57373', text: '#c0392b' };
            }
            const s = (ag.situacao || '').toLowerCase();
            if (s.includes('não atendido')) return { bg: '#f1f3f4', border: '#9aa0a6', text: '#5f6368' };
            if (s.includes('presença')) return { bg: '#e6f4ea', border: '#1e8e3e', text: '#137333' };
            if (s.includes('atendido') || s.includes('realizado')) return { bg: '#e8f0fe', border: '#1a73e8', text: '#174ea6' };
            if (s.includes('agendado')) return { bg: '#fef7e0', border: '#f9ab00', text: '#b06000' };
            return { bg: '#f1f3f4', border: '#9aa0a6', text: '#5f6368' };
        }


        // =====================================================================
        // HISTÓRICO DE PACIENTES DAS ÚLTIMAS 4 SEMANAS (+ SEMANA ATUAL EM TELA)
        // =====================================================================
        const cacheHistorico4SemanasPorChave = new Map();

        async function obterRegistrosUltimas4SemanasESemanaAtual(forcarRecarregar = false) {
            const dtIni4Sem = adicionarDias(inicioSemanaAtual, -28); // 4 semanas completas para trás (28 dias <= limite 30 dias do GSUS)
            const dtFim4Sem = adicionarDias(inicioSemanaAtual, -1);
            const iniBR = formatarDataBR(dtIni4Sem);
            const fimBR = formatarDataBR(dtFim4Sem);

            const modoTodos = isModoLocalTodos();
            let idBusca = '';
            if (!modoTodos) {
                if (!idProfissionalAtivo) {
                    idProfissionalAtivo = await buscarIdProfissionalPorNome(profissionalAtivo);
                }
                idBusca = idProfissionalAtivo || (
                    normalizarTexto(profissionalAtivo) === normalizarTexto(CONFIG.nomeProfissionalPadrao)
                        ? CONFIG.idProfissional
                        : ''
                );
            }

            const chaveCache = `${modoTodos ? 'TODOS' : (idBusca || profissionalAtivo)}_${iniBR}_${fimBR}`;
            let historico4Sem = [];

            if (!forcarRecarregar && cacheHistorico4SemanasPorChave.has(chaveCache)) {
                historico4Sem = cacheHistorico4SemanasPorChave.get(chaveCache);
            } else {
                try {
                    historico4Sem = await buscarSemanaCompleta(idBusca, iniBR, fimBR);
                    cacheHistorico4SemanasPorChave.set(chaveCache, historico4Sem);
                } catch (e) {
                    console.warn('Aviso ao buscar pacientes das últimas 4 semanas:', e);
                    historico4Sem = [];
                }
            }

            // Junta últimas 4 semanas + semana atual aberta na tela, ordenando do agendamento mais recente para o mais antigo
            const combinados = [...(registrosSemanaCache || []), ...(historico4Sem || [])];
            const mapaUnicosAg = new Map();

            combinados.forEach(r => {
                if (!r || !r.prontuario || !r.nome) return;
                const s = (r.situacao || '').toLowerCase();
                if (s.includes('cancelado') || s.includes('transferido')) return;
                const k = r.codAgendamento || `${r.prontuario}_${r.data}_${r.hora}_${r.profissional}`;
                if (!mapaUnicosAg.has(k)) mapaUnicosAg.set(k, r);
            });

            return Array.from(mapaUnicosAg.values()).sort((a, b) => {
                const [da, ma, aa] = String(a.data || '').split('/');
                const [db, mb, ab] = String(b.data || '').split('/');
                // Mais recentes primeiro (assim pegamos sempre o último dia/horário habitual do paciente)
                return `${ab}${mb}${db} ${b.hora}`.localeCompare(`${aa}${ma}${da} ${a.hora}`);
            });
        }

      // =====================================================================
        // MODAL DE AGENDAMENTO RÁPIDO PELO BOTÃO SUPERIOR ("➕ Agendar")
        // =====================================================================
        function abrirModalAgendarRapidoBarra() {
            const dias = getDiasDaSemanaAtual();
            const modoTodos = isModoLocalTodos();

            const profsDisponiveis = Array.from(new Set(
                ofertasSemanaCache
                .map(o => (o.profissional || '').toUpperCase())
                .filter(Boolean)
            )).sort((a, b) => a.localeCompare(b));

            const existente = document.getElementById('gsus-modal-overlay');
            if (existente) existente.remove();

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-overlay';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: rgba(0,0,0,0.48);
                z-index: 100000; display: flex; align-items: center; justify-content: center;
            `;

            const modal = document.createElement('div');
            modal.style.cssText = `
                background: #fff; border-radius: 10px; width: 540px; max-width: 95%; max-height: 90vh;
                display: flex; flex-direction: column; overflow: hidden;
                box-shadow: 0 12px 34px rgba(0,0,0,0.28);
                font-family: 'Segoe UI', Arial, sans-serif;
            `;

            modal.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:14px 18px; background:#1b7a46; color:#fff;">
                    <div>
                        <div style="font-size:15px; font-weight:bold;">➕ Novo Agendamento (${dias[0].dataBR} — ${dias[4].dataBR})</div>
                        <div style="font-size:11px; opacity:0.92; margin-top:2px;">Escolha o horário livre ou bloqueado e selecione o paciente</div>
                    </div>
                    <button id="fechar-modal-ag-rapido" style="border:none; background:none; font-size:19px; cursor:pointer; color:#fff;">✕</button>
                </div>

                <div id="corpo-modal-ag-rapido" style="padding:16px 18px; overflow-y:auto; flex:1; font-size:12px;">
                    ${modoTodos ? `
                        <div style="margin-bottom:10px;">
                            <div style="font-weight:bold; color:#165C9F; margin-bottom:4px;">👤 Profissional:</div>
                            <select id="sel-prof-ag-rapido" style="width:100%; padding:7px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                                <option value="">Todos os profissionais (${profsDisponiveis.length})</option>
                                ${profsDisponiveis.map(p => `<option value="${p}">${p}</option>`).join('')}
                            </select>
                        </div>
                    ` : ''}

                    <div style="margin-bottom:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                            <span style="font-weight:bold; color:#165C9F;">🕒 1. Escolha o Dia e Horário:</span>
                            <label style="font-size:11px; color:#555; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                                <input type="checkbox" id="chk-incluir-bloq-ag-rapido" checked style="margin:0;"> Incluir bloqueados
                            </label>
                        </div>
                        <select id="sel-oferta-ag-rapido" style="width:100%; padding:7px; border:1px solid #1b7a46; border-radius:5px; font-size:12px; font-weight:bold;"></select>
                        <div id="aviso-bloq-ag-rapido" style="display:none; background:#fef9e7; border:1px solid #f1c40f; color:#7d6608; padding:6px 8px; border-radius:4px; font-size:11px; margin-top:6px;"></div>
                    </div>

                    <div style="margin-bottom:10px;">
                        <div style="font-weight:bold; color:#165C9F; margin-bottom:4px;">2. Pacientes atendidos/agendados (últimas 4 semanas):</div>
                        <select id="sel-paciente-agenda" style="width:100%; padding:7px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                            <option value="">⏳ Carregando pacientes das últimas 4 semanas...</option>
                        </select>
                    </div>

                    <div style="margin-bottom:10px;">
                        <div style="font-weight:bold; color:#165C9F; margin-bottom:4px;">3. Ou digite o Nº do Prontuário:</div>
                        <div style="display:flex; gap:6px; align-items:center;">
                            <input type="text" id="inp-pront-agendar" placeholder="Ex: 6445185" style="width:130px; padding:7px 9px; border:1px solid #bbb; border-radius:5px; font-size:12px; font-weight:bold;">
                            <input type="text" id="inp-nome-agendar" readonly placeholder="Nome do paciente aparecerá aqui..." style="flex:1; padding:7px 9px; border:1px solid #ddd; background:#f4f7fa; border-radius:5px; font-size:12px; color:#222; font-weight:bold;">
                        </div>
                    </div>

                    <div style="background:#f8fafc; border:1px solid #dce4ec; border-radius:6px; padding:10px; margin-bottom:12px;">
                        <div style="font-weight:bold; color:#333; margin-bottom:6px;">4. Buscar Paciente no Sistema GSUS (Nome, CPF ou CNS):</div>
                        <div style="display:flex; gap:6px; margin-bottom:6px;">
                            <input type="text" id="inp-busca-sist-nome" placeholder="Nome do paciente..." style="flex:1; padding:6px 8px; border:1px solid #ccc; border-radius:4px; font-size:12px;">
                            <input type="text" id="inp-busca-sist-doc" placeholder="CPF ou CNS (opcional)..." style="width:155px; padding:6px 8px; border:1px solid #ccc; border-radius:4px; font-size:12px;">
                            <button type="button" id="btn-buscar-sist-pac" style="padding:6px 12px; background:#165C9F; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold; font-size:12px;">🔍 Buscar</button>
                        </div>
                        <div id="res-busca-sist-pac" style="max-height:130px; overflow-y:auto;"></div>
                    </div>

                    <div style="margin-bottom:12px;">
                        <div style="font-weight:bold; color:#333; margin-bottom:4px;">Observação (opcional):</div>
                        <input type="text" id="inp-obs-agendar" maxlength="250" placeholder="Opcional..." style="width:100%; box-sizing:border-box; padding:7px 9px; border:1px solid #ccc; border-radius:5px; font-size:12px;">
                    </div>

                    <button type="button" id="btn-confirmar-ag-rapido" style="width:100%; padding:11px; background:#1b7a46; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:13px;">
                        ✓ Confirmar Agendamento
                    </button>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
            modal.querySelector('#fechar-modal-ag-rapido').onclick = () => overlay.remove();

            const selProf = modal.querySelector('#sel-prof-ag-rapido');
            const selOferta = modal.querySelector('#sel-oferta-ag-rapido');
            const chkIncluirBloq = modal.querySelector('#chk-incluir-bloq-ag-rapido');
            const avisoBloq = modal.querySelector('#aviso-bloq-ag-rapido');
            const selPacAgenda = modal.querySelector('#sel-paciente-agenda');
            const inpPront = modal.querySelector('#inp-pront-agendar');
            const inpNome = modal.querySelector('#inp-nome-agendar');
            const btnConfirmar = modal.querySelector('#btn-confirmar-ag-rapido');

            const mapaOfertasPorCod = new Map();
            let registrosHistorico4Sem = [...registrosSemanaCache];

            const atualizarComboOfertas = () => {
                const profFiltro = selProf ? selProf.value : '';
                const incluirBloq = chkIncluirBloq.checked;

                const candidatas = ofertasSemanaCache
                .filter(o => {
                    const s = (o.situacao || '').toLowerCase();
                    if (!s.includes('livre') && !(incluirBloq && s.includes('bloqueado'))) return false;
                    if (profFiltro && (o.profissional || '').toUpperCase() !== profFiltro) return false;
                    return true;
                })
                .sort((a, b) => {
                    const [da, ma, aa] = a.data.split('/');
                    const [db, mb, ab] = b.data.split('/');
                    return `${aa}${ma}${da} ${a.horaInicio}`.localeCompare(`${ab}${mb}${db} ${b.horaInicio}`);
                });

                mapaOfertasPorCod.clear();
                if (candidatas.length === 0) {
                    selOferta.innerHTML = `<option value="">Nenhum horário disponível encontrado nesta semana</option>`;
                    avisoBloq.style.display = 'none';
                    return;
                }

                selOferta.innerHTML = candidatas.map(o => {
                    mapaOfertasPorCod.set(String(o.codOfertaHorario), o);
                    const isBloq = (o.situacao || '').toLowerCase().includes('bloqueado');
                    const mot = isBloq ? (motivosBloqueioCache.get(o.codOfertaHorario) || motivosBloqueioCache.get(`DT_${o.data} ${o.horaInicio}`) || '') : '';
                    const profTxt = modoTodos && o.profissional ? ` • ${abreviarNome(o.profissional)}` : '';
                    const statusTxt = isBloq ? `🔒 BLOQUEADO${mot ? ` (${abreviarMotivo(mot)})` : ''}` : '✅ Livre';
                    return `<option value="${o.codOfertaHorario}">${nomeDiaSemanaCurto(o.data)} ${o.data} às ${o.horaInicio}${profTxt} — ${statusTxt}</option>`;
                }).join('');

                atualizarEstadoBloqueadoSelecionado();
            };

            const atualizarEstadoBloqueadoSelecionado = () => {
                const of = mapaOfertasPorCod.get(selOferta.value);
                const isBloq = of && (of.situacao || '').toLowerCase().includes('bloqueado');
                if (isBloq) {
                    const mot = motivosBloqueioCache.get(of.codOfertaHorario) || motivosBloqueioCache.get(`DT_${of.data} ${of.horaInicio}`) || '';
                    avisoBloq.style.display = 'block';
                    avisoBloq.innerHTML = `🔒 Horário bloqueado${mot ? ` (<b>${mot}</b>)` : ''}. Será <b>desbloqueado e agendado</b> automaticamente.`;
                    btnConfirmar.style.background = '#d35400';
                    btnConfirmar.innerText = '🔓 Desbloquear e Confirmar Agendamento';
                } else {
                    avisoBloq.style.display = 'none';
                    btnConfirmar.style.background = '#1b7a46';
                    btnConfirmar.innerText = '✓ Confirmar Agendamento';
                }
            };

            const atualizarComboPacientesSemana = (carregando = false) => {
                const valorSelecionadoAntes = selPacAgenda.value;
                const profFiltro = selProf ? selProf.value : '';
                const pacientesPorProf = new Map();

                registrosHistorico4Sem.forEach(r => {
                    if (!r.prontuario || !r.nome) return;
                    const prof = (r.profissional || 'OUTROS').toUpperCase();
                    if (!modoTodos && prof !== profissionalAtivo) return;
                    if (profFiltro && prof !== profFiltro) return;
                    if (!pacientesPorProf.has(prof)) pacientesPorProf.set(prof, new Map());
                    const mapaProf = pacientesPorProf.get(prof);
                    // Como registrosHistorico4Sem já está ordenado do mais recente p/ o mais antigo, guarda a última data/hora
                    if (!mapaProf.has(r.prontuario)) {
                        mapaProf.set(r.prontuario, {
                            nome: r.nome,
                            ultData: r.data,
                            ultHora: (r.hora || '').slice(0, 5)
                        });
                    }
                });

                let totalPacs = 0;
                pacientesPorProf.forEach(m => { totalPacs += m.size; });

                let htmlOpts = `<option value="">${
                    carregando
                        ? '⏳ Buscando pacientes das últimas 4 semanas...'
                        : `-- Selecione um paciente (${totalPacs} encontrado${totalPacs === 1 ? '' : 's'} nas últ. 4 semanas) --`
                }</option>`;

                Array.from(pacientesPorProf.keys()).sort((a, b) => a.localeCompare(b)).forEach(prof => {
                    const listaPacs = Array.from(pacientesPorProf.get(prof).entries()).sort((a, b) => a[1].nome.localeCompare(b[1].nome));
                    if (modoTodos && !profFiltro) htmlOpts += `<optgroup label="👤 ${prof}">`;
                    listaPacs.forEach(([pront, info]) => {
                        const ultTxt = info.ultData ? ` • Últ: ${nomeDiaSemanaCurto(info.ultData)} ${info.ultData.slice(0, 5)} ${info.ultHora}` : '';
                        htmlOpts += `<option value="${pront}" data-nome="${info.nome.replace(/"/g, '&quot;')}">${info.nome} (Pront: ${pront}${ultTxt})</option>`;
                    });
                    if (modoTodos && !profFiltro) htmlOpts += `</optgroup>`;
                });

                selPacAgenda.innerHTML = htmlOpts;
                if (valorSelecionadoAntes) selPacAgenda.value = valorSelecionadoAntes;
            };

            if (selProf) {
                selProf.onchange = () => {
                    atualizarComboOfertas();
                    atualizarComboPacientesSemana(false);
                };
            }
            chkIncluirBloq.onchange = atualizarComboOfertas;
            selOferta.onchange = atualizarEstadoBloqueadoSelecionado;

            atualizarComboOfertas();
            atualizarComboPacientesSemana(true);

            obterRegistrosUltimas4SemanasESemanaAtual(false).then(lista4Sem => {
                if (!document.body.contains(modal)) return;
                registrosHistorico4Sem = lista4Sem;
                atualizarComboPacientesSemana(false);
            });

            selPacAgenda.onchange = () => {
                const opt = selPacAgenda.options[selPacAgenda.selectedIndex];
                if (selPacAgenda.value) {
                    inpPront.value = selPacAgenda.value;
                    inpNome.value = opt?.dataset?.nome || '';
                }
            };

            let timerPront = null;
            const consultarProntDigitado = async () => {
                const p = inpPront.value.replace(/\D/g, '');
                if (!p) { inpNome.value = ''; return; }
                inpNome.value = '⏳ Buscando prontuário...';
                try {
                    const nomeAchado = await obterNomePacientePorProntuarioGSUS(p);
                    inpNome.value = nomeAchado || '⚠️ Prontuário não encontrado';
                } catch (e) {
                    inpNome.value = '⚠️ Erro ao consultar prontuário';
                }
            };
            inpPront.addEventListener('input', () => {
                clearTimeout(timerPront);
                timerPront = setTimeout(consultarProntDigitado, 550);
            });
            inpPront.addEventListener('blur', consultarProntDigitado);

            const inpBuscaNome = modal.querySelector('#inp-busca-sist-nome');
            const inpBuscaDoc = modal.querySelector('#inp-busca-sist-doc');
            const btnBuscarSist = modal.querySelector('#btn-buscar-sist-pac');
            const divResSist = modal.querySelector('#res-busca-sist-pac');

            const executarBuscaSistema = async () => {
                const termoNome = inpBuscaNome.value.trim();
                const termoDoc = inpBuscaDoc.value.replace(/\D/g, '');
                if (!termoNome && !termoDoc) {
                    alert('Informe o nome ou o CPF/CNS do paciente para buscar no sistema.');
                    return;
                }
                divResSist.innerHTML = `<div style="text-align:center; padding:10px; color:#165C9F;">⏳ Pesquisando na base do GSUS...</div>`;
                const filtro = { nome: termoNome };
                if (termoDoc.length === 11) filtro.cpf = termoDoc;
                else if (termoDoc.length > 11) filtro.cns = termoDoc;
                else if (termoDoc) filtro.prontuario = termoDoc;

                try {
                    const lista = await pesquisarPacientesNoSistemaGSUS(filtro);
                    if (lista.length === 0) {
                        divResSist.innerHTML = `<div style="text-align:center; padding:8px; color:#777; font-size:11px;">Nenhum paciente encontrado.</div>`;
                        return;
                    }
                    divResSist.innerHTML = lista.map(p => `
                        <div class="item-pac-sist" data-pront="${p.prontuario}" data-nome="${p.nome}"
                             style="padding:6px 8px; border:1px solid #dce4ec; background:#fff; border-radius:4px; margin-bottom:4px; cursor:pointer; display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <div style="font-weight:bold; color:#165C9F; font-size:11px;">${p.nome}</div>
                                <div style="font-size:10px; color:#555;">Pront: <b>${p.prontuario}</b> • Nasc: ${p.nasc} • Mãe: ${p.mae}</div>
                            </div>
                            <span style="padding:3px 7px; background:#e8f6ee; color:#1b7a46; border-radius:4px; font-weight:bold; font-size:10px;">Selecionar</span>
                        </div>
                    `).join('');

                    divResSist.querySelectorAll('.item-pac-sist').forEach(row => {
                        row.onmouseover = () => row.style.background = '#eef5fc';
                        row.onmouseout = () => row.style.background = '#fff';
                        row.onclick = () => {
                            inpPront.value = row.dataset.pront;
                            inpNome.value = row.dataset.nome;
                            divResSist.innerHTML = `<div style="padding:6px 8px; background:#e8f6ee; color:#155d35; border-radius:4px; font-size:11px;">✅ Selecionado: <b>${row.dataset.nome}</b> (${row.dataset.pront})</div>`;
                        };
                    });
                } catch (err) {
                    divResSist.innerHTML = `<div style="color:#c0392b; font-size:11px; padding:6px;">Erro ao pesquisar pacientes no GSUS.</div>`;
                }
            };

            btnBuscarSist.onclick = executarBuscaSistema;
            inpBuscaNome.addEventListener('keydown', (e) => { if (e.key === 'Enter') executarBuscaSistema(); });
            inpBuscaDoc.addEventListener('keydown', (e) => { if (e.key === 'Enter') executarBuscaSistema(); });

            btnConfirmar.onclick = async () => {
                const ofertaEscolhida = mapaOfertasPorCod.get(selOferta.value);
                const prontFinal = inpPront.value.replace(/\D/g, '');
                const obsFinal = modal.querySelector('#inp-obs-agendar').value.trim();

                if (!ofertaEscolhida) {
                    alert('Selecione um horário disponível.');
                    return;
                }
                if (!prontFinal) {
                    alert('Selecione ou informe o número de prontuário do paciente.');
                    inpPront.focus();
                    return;
                }

                modal.querySelector('#corpo-modal-ag-rapido').innerHTML = `
                    <div style="text-align:center; padding:35px 15px; color:#1b7a46; font-size:13px;">
                        ⏳ Efetivando agendamento no GSUS...
                    </div>
                `;

                try {
                    await agendarPacienteNoGSUS(ofertaEscolhida, prontFinal, obsFinal);
                    overlay.remove();
                    renderizarAgenda();
                } catch (err) {
                    alert(`❌ Não foi possível concluir o agendamento:\n\n${err.message}`);
                    overlay.remove();
                    renderizarAgenda();
                }
            };
        }

        // =====================================================================
        // MODAL DE AGENDAMENTO EM LOTE (BASEADO NAS ÚLTIMAS 4 SEMANAS + SEMANA ATUAL)
        // =====================================================================
        async function abrirModalAgendarEmLote() {
            const dias = getDiasDaSemanaAtual();
            const modoTodos = isModoLocalTodos();

            const existente = document.getElementById('gsus-modal-overlay');
            if (existente) existente.remove();

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-overlay';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: rgba(0,0,0,0.52);
                z-index: 100000; display: flex; align-items: center; justify-content: center;
            `;

            const modal = document.createElement('div');
            modal.style.cssText = `
                background: #fff; border-radius: 10px; width: 1120px; max-width: 97%; max-height: 92vh;
                display: flex; flex-direction: column; overflow: hidden;
                box-shadow: 0 14px 38px rgba(0,0,0,0.32);
                font-family: 'Segoe UI', Arial, sans-serif;
            `;

            modal.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:14px 18px; background:#165C9F; color:#fff;">
                    <div>
                        <div style="font-size:15px; font-weight:bold;">📆 Agendar em Lote — Pacientes das Últimas 4 Semanas</div>
                        <div style="font-size:11px; opacity:0.92; margin-top:2px;">Referência na tela: ${dias[0].dataBR} — ${dias[4].dataBR}</div>
                    </div>
                    <button id="fechar-modal-ag-lote" style="border:none; background:none; font-size:19px; cursor:pointer; color:#fff;">✕</button>
                </div>
                <div id="corpo-modal-ag-lote" style="padding:16px 18px; overflow-y:auto; flex:1; font-size:12px;">
                    <div style="text-align:center; padding:45px 15px; color:#165C9F; font-size:13px;">
                        ⏳ Buscando pacientes atendidos/agendados nas últimas 4 semanas...
                    </div>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
            modal.querySelector('#fechar-modal-ag-lote').onclick = () => overlay.remove();

            const todos4Sem = await obterRegistrosUltimas4SemanasESemanaAtual(false);
            if (!document.body.contains(modal)) return;

            // Agrupa para manter 1 única linha por Paciente (+ Profissional), usando o último dia da semana e horário dele
            // e projetando a data-base para o mesmo dia útil dentro de `inicioSemanaAtual`!
            const mapaPacUnico = new Map();
            const temAlgumNaSemanaExibida = registrosSemanaCache.some(r => {
                if (!r.prontuario || !r.nome) return false;
                if (!modoTodos && (r.profissional || '').toUpperCase() !== profissionalAtivo) return false;
                const s = (r.situacao || '').toLowerCase();
                return !s.includes('cancelado') && !s.includes('transferido');
            });

            todos4Sem.forEach(r => {
                if (!r.prontuario || !r.nome) return;
                const profUpper = (r.profissional || '').toUpperCase();
                if (!modoTodos && profUpper !== profissionalAtivo) return;
                const s = (r.situacao || '').toLowerCase();
                if (s.includes('cancelado') || s.includes('transferido')) return;

                const prontLimpo = String(r.prontuario).replace(/\D/g, '');
                const chaveUnica = `${profUpper}__${prontLimpo}`;
                if (mapaPacUnico.has(chaveUnica)) return; // Como todos4Sem está do mais recente ao mais antigo, o 1º é o último horário dele!

                const dtOrig = parseDataBR(r.data);
                if (!dtOrig) return;
                const diaSem = dtOrig.getDay(); // 1 = Seg ... 5 = Sex
                const offsetDia = (diaSem >= 1 && diaSem <= 5) ? (diaSem - 1) : 0;
                const dataBaseNaSemanaTela = formatarDataBR(adicionarDias(inicioSemanaAtual, offsetDia));
                const ehDaSemanaAtual = r.data === dataBaseNaSemanaTela;

                mapaPacUnico.set(chaveUnica, {
                    ...r,
                    dataUltimaVez: r.data,
                    data: dataBaseNaSemanaTela, // Ancorado na semana da tela para calcular +0 sem, +1 sem, +2 sem... certinho!
                    ehDaSemanaAtual
                });
            });

            const baseBruta = Array.from(mapaPacUnico.values()).sort((a, b) => {
                const [da, ma, aa] = a.data.split('/');
                const [db, mb, ab] = b.data.split('/');
                return `${aa}${ma}${da} ${a.hora}`.localeCompare(`${ab}${mb}${db} ${b.hora}`) || (a.profissional || '').localeCompare(b.profissional || '');
            });

            if (baseBruta.length === 0) {
                overlay.remove();
                alert('Não foram encontrados pacientes agendados nesta semana nem nas últimas 4 semanas.');
                return;
            }

            const profsUnicos = Array.from(new Set(baseBruta.map(r => (r.profissional || '').toUpperCase()).filter(Boolean))).sort();

            // Se a semana atual na tela estiver vazia (ex.: você navegou para 21/12 - 25/12), inclui "+0 sem (Esta semana exibida)" já marcada!
            const semanasOpcoes = [
                {
                    num: 0,
                    iniBR: dias[0].dataBR,
                    fimBR: dias[4].dataBR,
                    ehSemanaExibida: true
                }
            ];
            for (let s = 1; s <= CONFIG.semanasFuturasRecorrencia; s++) {
                const iniSem = adicionarDias(inicioSemanaAtual, s * 7);
                const fimSem = adicionarDias(iniSem, 4);
                semanasOpcoes.push({
                    num: s,
                    iniBR: formatarDataBR(iniSem),
                    fimBR: formatarDataBR(fimSem),
                    ehSemanaExibida: false
                });
            }

            const corpoModal = modal.querySelector('#corpo-modal-ag-lote');
            corpoModal.innerHTML = `
                <div id="etapa-1-ag-lote" style="max-width:760px; margin:0 auto;">
                    ${modoTodos ? `
                        <div style="margin-bottom:12px;">
                            <div style="font-weight:bold; color:#333; margin-bottom:4px;">👤 Filtrar Profissional:</div>
                            <select id="sel-prof-ag-lote" style="width:100%; padding:7px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                                <option value="">Todos os profissionais (${profsUnicos.length})</option>
                                ${profsUnicos.map(p => `<option value="${p}">${p}</option>`).join('')}
                            </select>
                        </div>
                    ` : ''}

                    <div style="margin-bottom:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                            <span style="font-weight:bold; color:#165C9F;">1. Pacientes identificados (últimas 4 semanas + semana atual):</span>
                            <div style="display:flex; gap:6px;">
                                <input type="text" id="inp-filtro-pac-lote" placeholder="Filtrar nome..." style="padding:3px 8px; font-size:11px; border:1px solid #cbd5e1; border-radius:4px; width:150px;">
                                <button type="button" id="btn-marcar-pacs-lote" style="padding:3px 8px; font-size:11px; border:1px solid #165C9F; background:#eef5fc; color:#165C9F; border-radius:4px; cursor:pointer;">Desmarcar todos</button>
                            </div>
                        </div>
                        <div id="lista-base-ag-lote" style="max-height:220px; overflow-y:auto; border:1px solid #dce4ec; border-radius:6px; padding:6px; background:#f8fafc; display:grid; gap:5px;"></div>
                    </div>

                    <div style="margin-bottom:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                            <span style="font-weight:bold; color:#165C9F;">2. Selecione em quais semanas deseja agendar:</span>
                            <button type="button" id="btn-marcar-semanas-lote" style="padding:3px 8px; font-size:11px; border:1px solid #165C9F; background:#eef5fc; color:#165C9F; border-radius:4px; cursor:pointer;">Marcar todas</button>
                        </div>
                        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:6px;">
                            ${semanasOpcoes.map(sem => {
                                const marcarPadrao = !temAlgumNaSemanaExibida
                                    ? (sem.num >= 0 && sem.num <= 2)
                                    : (sem.num >= 1 && sem.num <= 3);
                                const rotuloSem = sem.ehSemanaExibida
                                    ? `<b>Esta semana na tela:</b> ${sem.iniBR} a ${sem.fimBR}`
                                    : `<b>+${sem.num} sem:</b> ${sem.iniBR} a ${sem.fimBR}`;
                                return `
                                    <label style="display:flex; align-items:center; gap:7px; padding:7px 9px; border:1px solid ${sem.ehSemanaExibida ? '#93c5fd' : '#cbd5e1'}; border-radius:5px; background:${sem.ehSemanaExibida ? '#eff6ff' : '#fff'}; cursor:pointer;">
                                        <input type="checkbox" class="chk-semana-lote" value="${sem.num}" ${marcarPadrao ? 'checked' : ''}>
                                        <span>${rotuloSem}</span>
                                    </label>
                                `;
                            }).join('')}
                        </div>
                    </div>

                    <div style="margin-bottom:14px;">
                        <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; color:#333; font-weight:bold;">
                            <input type="checkbox" id="chk-auto-desbloq-lote" checked>
                            🔓 Se o horário estiver bloqueado na semana escolhida, desbloquear e agendar automaticamente
                        </label>
                    </div>

                    <button type="button" id="btn-verificar-vagas-lote" style="width:100%; padding:11px; background:#165C9F; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:13px;">
                        🔍 Verificar Disponibilidade e Revisar Grade Horizontal
                    </button>
                </div>

                <div id="etapa-2-ag-lote" style="display:none;"></div>
            `;

            const selProfLote = modal.querySelector('#sel-prof-ag-lote');
            const listaBaseEl = modal.querySelector('#lista-base-ag-lote');
            const inpFiltroPac = modal.querySelector('#inp-filtro-pac-lote');
            const btnMarcarPacs = modal.querySelector('#btn-marcar-pacs-lote');

            const renderizarBasePacientes = () => {
                const profFiltro = selProfLote ? selProfLote.value : '';
                const termoPac = normalizarTexto(inpFiltroPac?.value || '');
                const filtrados = baseBruta.filter(r => {
                    if (profFiltro && (r.profissional || '').toUpperCase() !== profFiltro) return false;
                    if (termoPac && !normalizarTexto(`${r.nome} ${r.prontuario}`).includes(termoPac)) return false;
                    return true;
                });

                listaBaseEl.innerHTML = filtrados.map((r, idx) => {
                    const tagOrigem = r.ehDaSemanaAtual
                        ? `<span style="color:#15803d;">Nesta semana (${r.dataUltimaVez.slice(0, 5)})</span>`
                        : `<span style="color:#0369a1;">Últ.: ${r.dataUltimaVez}</span>`;
                    return `
                        <label class="row-pac-base-lote" style="display:flex; justify-content:space-between; align-items:center; padding:6px 8px; background:#fff; border:1px solid #e2e8f0; border-radius:4px; cursor:pointer;">
                            <span style="display:flex; align-items:center; gap:7px;">
                                <input type="checkbox" class="chk-pac-base-lote" data-idx="${idx}" checked>
                                <span><b>${nomeDiaSemanaCurto(r.data)} ${r.hora.slice(0, 5)}</b> — <b class="gsus-censurar">${r.nome}</b> <span style="color:#666;">(Pront: <span class="gsus-censurar">${r.prontuario}</span>)</span></span>
                            </span>
                            <span style="font-size:10px; font-weight:bold; white-space:nowrap;">${modoTodos ? `${abreviarNome(r.profissional)} • ` : ''}${tagOrigem}</span>
                        </label>
                    `;
                }).join('');

                listaBaseEl.querySelectorAll('.chk-pac-base-lote').forEach((chk, i) => {
                    chk._regOrigem = filtrados[i];
                });
            };

            if (selProfLote) selProfLote.onchange = renderizarBasePacientes;
            if (inpFiltroPac) {
                inpFiltroPac.oninput = () => {
                    const termo = normalizarTexto(inpFiltroPac.value);
                    listaBaseEl.querySelectorAll('.row-pac-base-lote').forEach(lbl => {
                        const chk = lbl.querySelector('.chk-pac-base-lote');
                        const r = chk?._regOrigem;
                        const vis = !termo || normalizarTexto(`${r?.nome || ''} ${r?.prontuario || ''}`).includes(termo);
                        lbl.style.display = vis ? 'flex' : 'none';
                    });
                };
            }
            btnMarcarPacs.onclick = () => {
                const chksVisiveis = Array.from(listaBaseEl.querySelectorAll('.chk-pac-base-lote'))
                    .filter(c => c.closest('label')?.style.display !== 'none');
                const todosMarcados = chksVisiveis.every(c => c.checked);
                chksVisiveis.forEach(c => { c.checked = !todosMarcados; });
                btnMarcarPacs.innerText = !todosMarcados ? 'Desmarcar todos' : 'Marcar todos';
            };

            renderizarBasePacientes();

            const btnMarcarSemanas = modal.querySelector('#btn-marcar-semanas-lote');
            btnMarcarSemanas.onclick = () => {
                const chks = Array.from(modal.querySelectorAll('.chk-semana-lote'));
                const todas = chks.every(c => c.checked);
                chks.forEach(c => { c.checked = !todas; });
                btnMarcarSemanas.innerText = !todas ? 'Desmarcar todas' : 'Marcar todas';
            };

            modal.querySelector('#btn-verificar-vagas-lote').onclick = async () => {
                const registrosSelecionados = Array.from(listaBaseEl.querySelectorAll('.chk-pac-base-lote:checked'))
                .map(c => c._regOrigem);
                const semanasSelecionadas = Array.from(modal.querySelectorAll('.chk-semana-lote:checked'))
                .map(c => parseInt(c.value, 10))
                .sort((a, b) => a - b);
                const autoDesbloquear = modal.querySelector('#chk-auto-desbloq-lote').checked;

                if (registrosSelecionados.length === 0) {
                    alert('Selecione pelo menos um paciente da lista.');
                    return;
                }
                if (semanasSelecionadas.length === 0) {
                    alert('Selecione pelo menos uma semana para agendar.');
                    return;
                }

                const etapa1 = modal.querySelector('#etapa-1-ag-lote');
                const etapa2 = modal.querySelector('#etapa-2-ag-lote');
                etapa1.style.display = 'none';
                etapa2.style.display = 'block';
                etapa2.innerHTML = `<div style="text-align:center; padding:45px 15px; color:#165C9F; font-size:13px;">⏳ Consultando disponibilidade e agendamentos existentes nas ${semanasSelecionadas.length} semana(s)...</div>`;

                try {
                    const maxSem = Math.max(...semanasSelecionadas);
                    const minSem = Math.min(...semanasSelecionadas);
                    const dtInicioRange = adicionarDias(inicioSemanaAtual, minSem * 7);
                    const dtFimRange = adicionarDias(inicioSemanaAtual, maxSem * 7 + 4);
                    const totalDiasRange = Math.max(1, Math.round((dtFimRange - dtInicioRange) / 86400000) + 1);

                    const idBuscaProf = modoTodos
                    ? ''
                    : (idProfissionalAtivo || await buscarIdProfissionalPorNome(profissionalAtivo) || CONFIG.idProfissional);

                    // Divide em blocos de 28 dias caso o usuário marque um intervalo > 30 dias (limite do GSUS)
                    const buscarEmBlocos28d = async (fnIntervalo) => {
                        const promessas = [];
                        for (let offset = 0; offset < totalDiasRange; offset += 28) {
                            const iniB = formatarDataBR(adicionarDias(dtInicioRange, offset));
                            const fimB = formatarDataBR(adicionarDias(dtInicioRange, Math.min(offset + 27, totalDiasRange - 1)));
                            promessas.push(fnIntervalo(iniB, fimB));
                        }
                        const res = await Promise.all(promessas);
                        return res.flat();
                    };

                    const [ofertasFuturas, agendamentosFuturos] = await Promise.all([
                        buscarEmBlocos28d((ini, fim) => buscarOfertasDaSemana(idBuscaProf, ini, fim, 60)),
                        buscarEmBlocos28d((ini, fim) => buscarSemanaCompleta('', ini, fim))
                    ]);

                    const agendamentosAtivosFuturos = agendamentosFuturos.filter(a => {
                        const s = (a.situacao || '').toLowerCase();
                        return !s.includes('cancelado') && !s.includes('transferido');
                    });

                    const colunasSemanas = semanasSelecionadas.map(semNum => {
                        const iniSemFut = adicionarDias(inicioSemanaAtual, semNum * 7);
                        const fimSemFut = adicionarDias(iniSemFut, 4);
                        const prefixo = semNum === 0 ? 'Esta sem.' : `+${semNum} sem`;
                        return {
                            semNum,
                            iniSemFut,
                            fimSemFut,
                            rotuloTopo: `${prefixo} (${formatarDataBR(iniSemFut).slice(0, 5)} a ${formatarDataBR(fimSemFut).slice(0, 5)})`
                        };
                    });

                    const linhasMatriz = registrosSelecionados.map(reg => {
                        const dtOrigem = parseDataBR(reg.data);
                        const horaAlvo5 = reg.hora.slice(0, 5);
                        const profAlvoUpper = (reg.profissional || '').toUpperCase();
                        const prontAlvoLimpo = String(reg.prontuario || '').replace(/\D/g, '');

                        const celulas = colunasSemanas.map(colSem => {
                            const dtAlvo = adicionarDias(dtOrigem, colSem.semNum * 7);
                            const dataAlvoBR = formatarDataBR(dtAlvo);

                            const ofertasProfSemana = ofertasFuturas
                            .filter(o => {
                                const dt = parseDataBR(o.data);
                                if (!dt || dt < colSem.iniSemFut || dt > colSem.fimSemFut) return false;
                                const s = (o.situacao || '').toLowerCase();
                                const okSit = s.includes('livre') || (autoDesbloquear && s.includes('bloqueado'));
                                if (!okSit) return false;
                                if (modoTodos && profAlvoUpper && o.profissional) {
                                    return o.profissional === profAlvoUpper;
                                }
                                return true;
                            })
                            .sort((a, b) => {
                                const [da, ma, aa] = a.data.split('/');
                                const [db, mb, ab] = b.data.split('/');
                                return `${aa}${ma}${da} ${a.horaInicio}`.localeCompare(`${ab}${mb}${db} ${b.horaInicio}`);
                            });

                            const ofertaExata = ofertasProfSemana.find(o =>
                                o.data === dataAlvoBR && o.horaInicio.startsWith(horaAlvo5)
                            );

                            const ocupanteHorario = agendamentosAtivosFuturos.find(a =>
                                a.data === dataAlvoBR &&
                                a.hora.startsWith(horaAlvo5) &&
                                (!profAlvoUpper || (a.profissional || '').toUpperCase() === profAlvoUpper)
                            );

                            const jaAgendadoNaSemana = agendamentosAtivosFuturos.find(a => {
                                const dt = parseDataBR(a.data);
                                if (!dt || dt < colSem.iniSemFut || dt > colSem.fimSemFut) return false;
                                const prontA = String(a.prontuario || '').replace(/\D/g, '');
                                if (prontA !== prontAlvoLimpo) return false;
                                if (profAlvoUpper && (a.profissional || '').toUpperCase() !== profAlvoUpper) return false;
                                return true;
                            });

                            let motivoIndisponivel = null;
                            if (!ofertaExata) {
                                if (ocupanteHorario) {
                                    const prontOcup = String(ocupanteHorario.prontuario || '').replace(/\D/g, '');
                                    if (prontOcup === prontAlvoLimpo) {
                                        motivoIndisponivel = {
                                            tipo: 'mesmo_paciente',
                                            texto: '📌 Já agendado',
                                            tooltip: `Já está agendado para ${ocupanteHorario.nome} em ${ocupanteHorario.data} às ${ocupanteHorario.hora}`
                                        };
                                    } else {
                                        motivoIndisponivel = {
                                            tipo: 'outro_paciente',
                                            texto: `👤 ${abreviarNome(ocupanteHorario.nome)}`,
                                            tooltip: `Horário ocupado por ${ocupanteHorario.nome} (Pront: ${ocupanteHorario.prontuario})`
                                        };
                                    }
                                } else if (jaAgendadoNaSemana) {
                                    motivoIndisponivel = {
                                        tipo: 'mesmo_paciente',
                                        texto: `📌 Já ag. (${nomeDiaSemanaCurto(jaAgendadoNaSemana.data)} ${jaAgendadoNaSemana.hora.slice(0, 5)})`,
                                        tooltip: `Paciente já agendado nesta semana em ${jaAgendadoNaSemana.data} às ${jaAgendadoNaSemana.hora}`
                                    };
                                } else {
                                    motivoIndisponivel = {
                                        tipo: 'sem_oferta',
                                        texto: '⚠️ Sem oferta',
                                        tooltip: 'Não há oferta aberta ou livre neste horário'
                                    };
                                }
                            }

                            // Evita agendar duplicado na mesma semana caso o paciente já tenha outro horário marcado nela
                            const jaTemAgNaSemana = Boolean(jaAgendadoNaSemana);
                            if (ofertaExata && jaTemAgNaSemana) {
                                motivoIndisponivel = {
                                    tipo: 'mesmo_paciente',
                                    texto: `📌 Já ag. (${nomeDiaSemanaCurto(jaAgendadoNaSemana.data)} ${jaAgendadoNaSemana.hora.slice(0, 5)})`,
                                    tooltip: `Paciente já possui agendamento nesta semana em ${jaAgendadoNaSemana.data} às ${jaAgendadoNaSemana.hora}`
                                };
                            }

                            return {
                                semNum: colSem.semNum,
                                dataAlvoBR,
                                ofertaSelecionada: (!jaTemAgNaSemana && ofertaExata) ? ofertaExata : null,
                                opcoesSemana: ofertasProfSemana,
                                ativo: Boolean(!jaTemAgNaSemana && ofertaExata),
                                motivoIndisponivel
                            };
                        });

                        return {
                            reg,
                            horaAlvo5,
                            celulas
                        };
                    });

                    const contarProntos = () => {
                        let total = 0;
                        linhasMatriz.forEach(l => l.celulas.forEach(c => {
                            if (c.ativo && c.ofertaSelecionada) total++;
                        }));
                        return total;
                    };

                    const renderizarMatriz = () => {
                        const qtdProntos = contarProntos();

                        etapa2.innerHTML = `
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid #dce4ec;">
                                <div>
                                    <div style="font-weight:bold; color:#165C9F; font-size:13px;">📋 Grade de Agendamentos em Lote (${qtdProntos} agendamento(s) pronto(s))</div>
                                    <div style="font-size:11px; color:#555;">Cada linha é um paciente (últimas 4 semanas). Ajuste o dia/horário ou desmarque nas colunas à direita.</div>
                                </div>
                                <button type="button" id="btn-voltar-etapa1-lote" style="padding:5px 10px; background:#eee; border:1px solid #bbb; border-radius:4px; cursor:pointer; font-size:11px;">◀ Voltar</button>
                            </div>

                            <div style="max-height:380px; overflow:auto; border:1px solid #dce4ec; border-radius:6px; margin-bottom:12px;">
                                <table style="width:100%; border-collapse:collapse; font-size:11px;">
                                    <thead>
                                        <tr style="background:#e9eff5; color:#2c3e50;">
                                            <th style="position:sticky; left:0; z-index:3; background:#e9eff5; padding:8px; text-align:left; min-width:215px; border-right:2px solid #cbd5e1;">
                                                <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;">
                                                    <input type="checkbox" id="chk-todos-matriz-lote" ${qtdProntos > 0 ? 'checked' : ''}>
                                                    <span>Paciente / Último Horário</span>
                                                </label>
                                            </th>
                                            ${colunasSemanas.map((col, cIdx) => {
                                                const qtdCol = linhasMatriz.filter(l => l.celulas[cIdx].ativo && l.celulas[cIdx].ofertaSelecionada).length;
                                                return `
                                                    <th style="padding:8px; text-align:left; min-width:215px; border-right:1px solid #dce4ec;">
                                                        <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;">
                                                            <input type="checkbox" class="chk-col-sem-lote" data-cidx="${cIdx}" ${qtdCol > 0 ? 'checked' : ''}>
                                                            <span>${col.rotuloTopo}</span>
                                                        </label>
                                                    </th>
                                                `;
                                            }).join('')}
                                        </tr>
                                    </thead>
                                    <tbody id="tbody-matriz-lote"></tbody>
                                </table>
                            </div>

                            <button type="button" id="btn-executar-ag-lote" ${qtdProntos === 0 ? 'disabled' : ''}
                                    style="width:100%; padding:11px; background:${qtdProntos > 0 ? '#1b7a46' : '#95a5a6'}; color:#fff; border:none; border-radius:6px; cursor:${qtdProntos > 0 ? 'pointer' : 'not-allowed'}; font-weight:bold; font-size:13px;">
                                ✓ Confirmar ${qtdProntos} Agendamento(s) em Lote
                            </button>
                        `;

                        const tbody = etapa2.querySelector('#tbody-matriz-lote');

                        linhasMatriz.forEach((linha, rIdx) => {
                            const tr = document.createElement('tr');
                            tr.style.cssText = `border-bottom:1px solid #e2e8f0;`;

                            const algumAtivoLinha = linha.celulas.some(c => c.ativo && c.ofertaSelecionada);

                            let htmlLinha = `
                                <td style="position:sticky; left:0; z-index:2; background:#f8fafc; padding:7px 8px; border-right:2px solid #cbd5e1; vertical-align:top;">
                                    <div style="display:flex; align-items:flex-start; gap:6px;">
                                        <input type="checkbox" class="chk-row-pac-lote" data-ridx="${rIdx}" ${algumAtivoLinha ? 'checked' : ''} style="margin-top:2px;">
                                        <div>
                                            <div class="gsus-censurar" style="font-weight:bold; color:#111; font-size:11px;">${abreviarNome(linha.reg.nome)}</div>
                                            <div style="font-size:10px; color:#165C9F; font-weight:bold;">Padrão: ${nomeDiaSemanaCurto(linha.reg.data)} ${linha.horaAlvo5} <span style="color:#64748b; font-weight:normal;">(${linha.reg.dataUltimaVez.slice(0, 5)})</span></div>
                                            <div style="font-size:10px; color:#666;">Pront: <span class="gsus-censurar">${linha.reg.prontuario}</span>${modoTodos ? ' • ' + abreviarNome(linha.reg.profissional) : ''}</div>
                                        </div>
                                    </div>
                                </td>
                            `;

                            linha.celulas.forEach((cel, cIdx) => {
                                const isBloq = cel.ofertaSelecionada && (cel.ofertaSelecionada.situacao || '').toLowerCase().includes('bloqueado');
                                let bgCel = '#ffffff';
                                let statusMini = `<span style="color:#c0392b; font-weight:bold;">⚠️ Sem vaga</span>`;
                                let tooltipCel = '';

                                if (cel.ofertaSelecionada && cel.ativo) {
                                    bgCel = isBloq ? '#fef9e7' : '#f0fbf4';
                                    statusMini = isBloq
                                        ? `<span style="color:#d35400; font-weight:bold;">🔒 Desbloq.+Ag.</span>`
                                        : `<span style="color:#1e8449; font-weight:bold;">✅ Agendar</span>`;
                                } else if (cel.ofertaSelecionada && !cel.ativo) {
                                    bgCel = '#f8f9fa';
                                    statusMini = `<span style="color:#777;">⏸️ Pular semana</span>`;
                                } else if (cel.motivoIndisponivel) {
                                    tooltipCel = cel.motivoIndisponivel.tooltip || '';
                                    if (cel.motivoIndisponivel.tipo === 'mesmo_paciente') {
                                        bgCel = '#eef5fc';
                                        statusMini = `<span style="color:#165C9F; font-weight:bold;" title="${tooltipCel}">${cel.motivoIndisponivel.texto}</span>`;
                                    } else if (cel.motivoIndisponivel.tipo === 'outro_paciente') {
                                        bgCel = '#fdecea';
                                        statusMini = `<span class="gsus-censurar" style="color:#a50e0e; font-weight:bold; max-width:140px; display:inline-block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; vertical-align:bottom;" title="${tooltipCel}">${cel.motivoIndisponivel.texto}</span>`;
                                    } else {
                                        bgCel = '#f7f7f7';
                                        statusMini = `<span style="color:#777; font-weight:bold;" title="${tooltipCel}">${cel.motivoIndisponivel.texto}</span>`;
                                    }
                                }

                                const opcoesSelectHtml = [
                                    `<option value="">-- Não agendar --</option>`,
                                    ...cel.opcoesSemana.map(op => {
                                        const bl = (op.situacao || '').toLowerCase().includes('bloqueado');
                                        const selAttr = (cel.ofertaSelecionada && String(cel.ofertaSelecionada.codOfertaHorario) === String(op.codOfertaHorario)) ? 'selected' : '';
                                        return `<option value="${op.codOfertaHorario}" ${selAttr}>${nomeDiaSemanaCurto(op.data)} ${op.data.slice(0, 5)} ${op.horaInicio} (${bl ? '🔒 Bloq' : 'Livre'})</option>`;
                                    })
                                ].join('');

                                htmlLinha += `
                                    <td style="padding:6px 7px; border-right:1px solid #e2e8f0; background:${bgCel}; vertical-align:top;" title="${tooltipCel}">
                                        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:4px; font-size:10px;">
                                            <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer; min-width:0;">
                                                <input type="checkbox" class="chk-cel-matriz" data-ridx="${rIdx}" data-cidx="${cIdx}" ${cel.ativo ? 'checked' : ''} ${cel.opcoesSemana.length === 0 ? 'disabled' : ''} style="margin:0;">
                                                ${statusMini}
                                            </label>
                                            <span style="color:#666; white-space:nowrap;">${cel.dataAlvoBR.slice(0, 5)}</span>
                                        </div>
                                        <select class="sel-cel-matriz" data-ridx="${rIdx}" data-cidx="${cIdx}"
                                                style="width:100%; padding:4px; border:1px solid ${cel.ofertaSelecionada && cel.ativo ? '#94a3b8' : '#cbd5e1'}; border-radius:4px; font-size:10px; background:#fff;">
                                            ${opcoesSelectHtml}
                                        </select>
                                    </td>
                                `;
                            });

                            tr.innerHTML = htmlLinha;
                            tbody.appendChild(tr);
                        });

                        etapa2.querySelector('#btn-voltar-etapa1-lote').onclick = () => {
                            etapa2.style.display = 'none';
                            etapa1.style.display = 'block';
                        };

                        etapa2.querySelector('#chk-todos-matriz-lote').onchange = (e) => {
                            const marcar = e.target.checked;
                            linhasMatriz.forEach(l => l.celulas.forEach(c => {
                                if (marcar && !c.ofertaSelecionada && c.opcoesSemana.length > 0 && c.motivoIndisponivel?.tipo !== 'mesmo_paciente') {
                                    c.ofertaSelecionada = c.opcoesSemana[0];
                                }
                                c.ativo = marcar && Boolean(c.ofertaSelecionada);
                            }));
                            renderizarMatriz();
                        };

                        etapa2.querySelectorAll('.chk-col-sem-lote').forEach(chkCol => {
                            chkCol.onchange = (e) => {
                                const cIdx = parseInt(e.target.dataset.cidx, 10);
                                const marcar = e.target.checked;
                                linhasMatriz.forEach(l => {
                                    const c = l.celulas[cIdx];
                                    if (marcar && !c.ofertaSelecionada && c.opcoesSemana.length > 0 && c.motivoIndisponivel?.tipo !== 'mesmo_paciente') {
                                        c.ofertaSelecionada = c.opcoesSemana[0];
                                    }
                                    c.ativo = marcar && Boolean(c.ofertaSelecionada);
                                });
                                renderizarMatriz();
                            };
                        });

                        tbody.querySelectorAll('.chk-row-pac-lote').forEach(chkRow => {
                            chkRow.onchange = (e) => {
                                const rIdx = parseInt(e.target.dataset.ridx, 10);
                                const marcar = e.target.checked;
                                linhasMatriz[rIdx].celulas.forEach(c => {
                                    if (marcar && !c.ofertaSelecionada && c.opcoesSemana.length > 0 && c.motivoIndisponivel?.tipo !== 'mesmo_paciente') {
                                        c.ofertaSelecionada = c.opcoesSemana[0];
                                    }
                                    c.ativo = marcar && Boolean(c.ofertaSelecionada);
                                });
                                renderizarMatriz();
                            };
                        });

                        tbody.querySelectorAll('.chk-cel-matriz').forEach(chkCel => {
                            chkCel.onchange = (e) => {
                                const rIdx = parseInt(e.target.dataset.ridx, 10);
                                const cIdx = parseInt(e.target.dataset.cidx, 10);
                                const cel = linhasMatriz[rIdx].celulas[cIdx];
                                if (e.target.checked && !cel.ofertaSelecionada && cel.opcoesSemana.length > 0) {
                                    cel.ofertaSelecionada = cel.opcoesSemana[0];
                                }
                                cel.ativo = e.target.checked && Boolean(cel.ofertaSelecionada);
                                renderizarMatriz();
                            };
                        });

                        tbody.querySelectorAll('.sel-cel-matriz').forEach(selCel => {
                            selCel.onchange = (e) => {
                                const rIdx = parseInt(e.target.dataset.ridx, 10);
                                const cIdx = parseInt(e.target.dataset.cidx, 10);
                                const cel = linhasMatriz[rIdx].celulas[cIdx];
                                const codEsc = e.target.value;
                                cel.ofertaSelecionada = cel.opcoesSemana.find(o => String(o.codOfertaHorario) === codEsc) || null;
                                cel.ativo = Boolean(cel.ofertaSelecionada);
                                renderizarMatriz();
                            };
                        });

                        etapa2.querySelector('#btn-executar-ag-lote').onclick = async () => {
                            const filaExecucao = [];
                            linhasMatriz.forEach(l => {
                                l.celulas.forEach(c => {
                                    if (c.ativo && c.ofertaSelecionada) {
                                        filaExecucao.push({ reg: l.reg, oferta: c.ofertaSelecionada });
                                    }
                                });
                            });
                            if (filaExecucao.length === 0) return;

                            let okCount = 0;
                            const erros = [];

                            for (let i = 0; i < filaExecucao.length; i++) {
                                const item = filaExecucao[i];
                                etapa2.innerHTML = `
                                    <div style="text-align:center; padding:45px 15px; color:#1b7a46; font-size:13px;">
                                        <div style="font-weight:bold; font-size:15px; margin-bottom:6px;">⏳ Agendando ${i + 1} de ${filaExecucao.length}...</div>
                                        <div><b>${abreviarNome(item.reg.nome)}</b> → ${item.oferta.data} às ${item.oferta.horaInicio}</div>
                                    </div>
                                `;
                                try {
                                    await agendarPacienteNoGSUS(item.oferta, item.reg.prontuario, '');
                                    okCount++;
                                } catch (err) {
                                    erros.push(`• ${abreviarNome(item.reg.nome)} (${item.oferta.data} ${item.oferta.horaInicio}): ${err.message}`);
                                }
                            }

                            cacheHistorico4SemanasPorChave.clear();
                            overlay.remove();
                            let resumoFinal = `✅ Agendamento em lote concluído!\n\nAgendados com sucesso: ${okCount} de ${filaExecucao.length}.`;
                            if (erros.length > 0) {
                                resumoFinal += `\n\n⚠️ Não concluídos (${erros.length}):\n${erros.join('\n')}`;
                            }
                            alert(resumoFinal);
                            renderizarAgenda();
                        };
                    };

                    renderizarMatriz();
                } catch (err) {
                    etapa2.innerHTML = `<div style="color:#c0392b; padding:20px; text-align:center;">Erro ao consultar ofertas futuras no GSUS.</div>`;
                }
            };
        }

        // =====================================================================
        // MODAL UNIFICADO DE HORÁRIO LIVRE OU BLOQUEADO (AGENDAR + BLOQUEAR/DESBLOQUEAR)
        // =====================================================================
        function abrirModalSlotDisponivel(ofertasAlvo, motivoBloqAtual = '') {
            const listaOfertas = Array.isArray(ofertasAlvo) ? ofertasAlvo : [ofertasAlvo];
            if (listaOfertas.length === 0) return;

            const isLote = listaOfertas.length > 1;
            const ofertaUnica = listaOfertas[0];
            const isBloqueado = !isLote && (ofertaUnica.situacao || '').toLowerCase().includes('bloqueado');

            const existente = document.getElementById('gsus-modal-overlay');
            if (existente) existente.remove();

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-overlay';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: rgba(0,0,0,0.48);
                z-index: 100000; display: flex; align-items: center; justify-content: center;
            `;

            const modal = document.createElement('div');
            modal.style.cssText = `
                background: #fff; border-radius: 10px; width: 520px; max-width: 95%; max-height: 90vh;
                display: flex; flex-direction: column; overflow: hidden;
                box-shadow: 0 12px 34px rgba(0,0,0,0.28);
                font-family: 'Segoe UI', Arial, sans-serif;
            `;

            if (isLote) {
                const optionsHtml = MOTIVOS_BLOQUEIO.map(m => `<option value="${m.value}">${m.text}</option>`).join('');
                const resumoHorariosHtml = `
                    <div style="max-height:130px; overflow-y:auto; background:#f8f9fa; border:1px solid #e1e4e8; border-radius:5px; padding:6px 8px; margin-bottom:10px; font-size:11px; color:#333;">
                        ${listaOfertas.slice().sort((a, b) => {
                            const [da, ma, aa] = a.data.split('/');
                            const [db, mb, ab] = b.data.split('/');
                            return `${aa}${ma}${da} ${a.horaInicio}`.localeCompare(`${ab}${mb}${db} ${b.horaInicio}`);
                        }).map(o => `<div>• <b>${o.data}</b> às <b>${o.horaInicio}</b></div>`).join('')}
                    </div>`;

                modal.innerHTML = `
                    <div style="padding:16px 18px;">
                        <div style="display:flex; justify-content:space-between; align-items:start; border-bottom:1px solid #eee; padding-bottom:10px; margin-bottom:12px;">
                            <div style="font-size:15px; font-weight:bold; color:#2c3e50;">🔒 Bloquear ${listaOfertas.length} Horários Selecionados</div>
                            <button id="fechar-modal-slot" style="border:none; background:none; font-size:18px; cursor:pointer; color:#777;">✕</button>
                        </div>
                        <div id="corpo-modal-slot">
                            ${resumoHorariosHtml}
                            <div style="font-size:12px; font-weight:bold; color:#333; margin-bottom:5px;">Motivo do Bloqueio:</div>
                            <select id="select-motivo-bloq" style="width:100%; padding:7px; margin-bottom:10px; border:1px solid #ccc; border-radius:5px; font-size:12px;">${optionsHtml}</select>
                            <div style="font-size:12px; font-weight:bold; color:#333; margin-bottom:5px;">Descrição / Justificativa:</div>
                            <textarea id="desc-motivo-bloq" rows="2" placeholder="Opcional (ou descreva se for Outro Motivo)..." style="width:100%; box-sizing:border-box; padding:7px; margin-bottom:12px; border:1px solid #ccc; border-radius:5px; font-size:12px;"></textarea>
                            <button id="btn-confirmar-bloq" style="width:100%; padding:10px; background:#5d6d7e; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:13px;">
                                🔒 Confirmar Bloqueio (${listaOfertas.length} horários)
                            </button>
                        </div>
                    </div>
                `;
                overlay.appendChild(modal);
                document.body.appendChild(overlay);
                overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
                modal.querySelector('#fechar-modal-slot').onclick = () => overlay.remove();
                modal.querySelector('#btn-confirmar-bloq').onclick = async () => {
                    const codMotivo = modal.querySelector('#select-motivo-bloq').value;
                    const desc = modal.querySelector('#desc-motivo-bloq').value.trim();
                    if (codMotivo === '100' && !desc) {
                        alert('Para "Outro Motivo", informe uma breve descrição.');
                        return;
                    }
                    modal.querySelector('#corpo-modal-slot').innerHTML = `<div style="text-align:center; padding:18px; color:#5d6d7e;">⏳ Bloqueando ${listaOfertas.length} horário(s)...</div>`;
                    const csvIds = listaOfertas.map(o => o.codOfertaHorario).join(',');
                    const res = await bloquearHorarioNoGSUS(csvIds, codMotivo, desc);
                    overlay.remove();
                    if (res.ok) {
                        modoBloqueioLote = false;
                        ofertasSelecionadasBloqueio.clear();
                        renderizarAgenda();
                    } else {
                        alert(`❌ Erro ao bloquear:\n\n${res.msg}`);
                    }
                };
                return;
            }

            const pacientesPorProf = new Map();
            registrosSemanaCache.forEach(r => {
                if (!r.prontuario || !r.nome) return;
                const prof = (r.profissional || 'OUTROS').toUpperCase();
                if (!isModoLocalTodos() && prof !== profissionalAtivo) return;
                if (!pacientesPorProf.has(prof)) pacientesPorProf.set(prof, new Map());
                pacientesPorProf.get(prof).set(r.prontuario, r.nome);
            });

            let optionsPacientesAgenda = `<option value="">-- Selecione um paciente já agendado na semana --</option>`;
            Array.from(pacientesPorProf.keys()).sort((a, b) => a.localeCompare(b)).forEach(prof => {
                const mapaPacs = pacientesPorProf.get(prof);
                const listaPacs = Array.from(mapaPacs.entries()).sort((a, b) => a[1].localeCompare(b[1]));
                if (isModoLocalTodos()) {
                    optionsPacientesAgenda += `<optgroup label="👤 ${prof}">`;
                }
                listaPacs.forEach(([pront, nome]) => {
                    optionsPacientesAgenda += `<option value="${pront}" data-nome="${nome}">${nome} (Pront: ${pront})</option>`;
                });
                if (isModoLocalTodos()) {
                    optionsPacientesAgenda += `</optgroup>`;
                }
            });

            const optionsBloqHtml = MOTIVOS_BLOQUEIO.map(m => `<option value="${m.value}">${m.text}</option>`).join('');
            const profSlotTexto = ofertaUnica.profissional || (!isModoLocalTodos() ? profissionalAtivo : '');

            modal.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:start; padding:14px 18px; background:${isBloqueado ? '#7f8c8d' : '#1b7a46'}; color:#fff;">
                    <div>
                        <div style="font-size:15px; font-weight:bold;">
                            ${isBloqueado ? '🔒 Horário Bloqueado — Agendar ou Desbloquear' : '📅 Agendar Paciente / Gerenciar Horário'}
                        </div>
                        <div style="font-size:12px; opacity:0.95; margin-top:3px;">
                            📅 <b>${ofertaUnica.data}</b> • 🕒 <b>${ofertaUnica.horario}</b>
                            ${profSlotTexto ? ` • 👤 ${abreviarNome(profSlotTexto)}` : ''}
                        </div>
                    </div>
                    <button id="fechar-modal-slot" style="border:none; background:none; font-size:19px; cursor:pointer; color:#fff;">✕</button>
                </div>

                <div style="display:flex; border-bottom:1px solid #dce4ec; background:#f8fafc;">
                    <button type="button" id="tab-btn-agendar" style="flex:1; padding:10px; border:none; border-bottom:3px solid #1b7a46; background:#fff; color:#1b7a46; font-weight:bold; font-size:12px; cursor:pointer;">
                        ➕ Agendar Paciente
                    </button>
                    <button type="button" id="tab-btn-gerenciar" style="flex:1; padding:10px; border:none; border-bottom:3px solid transparent; background:transparent; color:#555; font-weight:bold; font-size:12px; cursor:pointer;">
                        ${isBloqueado ? '🔓 Desbloquear Horário' : '🔒 Bloquear Horário'}
                    </button>
                </div>

                <div id="corpo-modal-slot" style="padding:16px 18px; overflow-y:auto; flex:1; font-size:12px;">
                    <div id="painel-tab-agendar">
                        ${isBloqueado ? `
                            <div style="background:#fef9e7; border:1px solid #f1c40f; color:#7d6608; padding:7px 10px; border-radius:5px; font-size:11px; margin-bottom:12px;">
                                🔒 Este horário está bloqueado${motivoBloqAtual ? ` (<b>${motivoBloqAtual}</b>)` : ''}. Ao confirmar, ele será <b>desbloqueado e agendado</b> automaticamente.
                            </div>
                        ` : ''}

                        <div style="margin-bottom:10px;">
                            <div style="font-weight:bold; color:#165C9F; margin-bottom:4px;">1. Pacientes agendados ${isModoLocalTodos() ? 'por profissional' : 'na sua agenda'}:</div>
                            <select id="sel-paciente-agenda" style="width:100%; padding:7px; border:1px solid #bbb; border-radius:5px; font-size:12px;">
                                ${optionsPacientesAgenda}
                            </select>
                        </div>

                        <div style="margin-bottom:10px;">
                            <div style="font-weight:bold; color:#165C9F; margin-bottom:4px;">2. Ou digite o Nº do Prontuário:</div>
                            <div style="display:flex; gap:6px; align-items:center;">
                                <input type="text" id="inp-pront-agendar" placeholder="Ex: 6445185" style="width:130px; padding:7px 9px; border:1px solid #bbb; border-radius:5px; font-size:12px; font-weight:bold;">
                                <input type="text" id="inp-nome-agendar" readonly placeholder="Nome do paciente aparecerá aqui..." style="flex:1; padding:7px 9px; border:1px solid #ddd; background:#f4f7fa; border-radius:5px; font-size:12px; color:#222; font-weight:bold;">
                            </div>
                        </div>

                        <div style="background:#f8fafc; border:1px solid #dce4ec; border-radius:6px; padding:10px; margin-bottom:12px;">
                            <div style="font-weight:bold; color:#333; margin-bottom:6px;">3. Buscar Paciente no Sistema GSUS (Nome, CPF ou CNS):</div>
                            <div style="display:flex; gap:6px; margin-bottom:6px;">
                                <input type="text" id="inp-busca-sist-nome" placeholder="Nome do paciente..." style="flex:1; padding:6px 8px; border:1px solid #ccc; border-radius:4px; font-size:12px;">
                                <input type="text" id="inp-busca-sist-doc" placeholder="CPF ou CNS (opcional)..." style="width:155px; padding:6px 8px; border:1px solid #ccc; border-radius:4px; font-size:12px;">
                                <button type="button" id="btn-buscar-sist-pac" style="padding:6px 12px; background:#165C9F; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold; font-size:12px;">🔍 Buscar</button>
                            </div>
                            <div id="res-busca-sist-pac" style="max-height:135px; overflow-y:auto;"></div>
                        </div>

                        <div style="margin-bottom:12px;">
                            <div style="font-weight:bold; color:#333; margin-bottom:4px;">Observação do Agendamento (opcional):</div>
                            <input type="text" id="inp-obs-agendar" maxlength="250" placeholder="Opcional..." style="width:100%; box-sizing:border-box; padding:7px 9px; border:1px solid #ccc; border-radius:5px; font-size:12px;">
                        </div>

                        <button type="button" id="btn-confirmar-agendamento-slot" style="width:100%; padding:11px; background:${isBloqueado ? '#d35400' : '#1b7a46'}; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:13px;">
                            ${isBloqueado ? '🔓 Desbloquear e Confirmar Agendamento' : '✓ Confirmar Agendamento'}
                        </button>
                    </div>

                    <div id="painel-tab-gerenciar" style="display:none;">
                        ${isBloqueado ? `
                            <div style="padding:10px 0;">
                                <div style="font-size:13px; color:#333; margin-bottom:12px;">
                                    Este horário está atualmente <b>Bloqueado</b>${motivoBloqAtual ? ` pelo motivo: <b>${motivoBloqAtual}</b>` : ''}.
                                </div>
                                <button type="button" id="btn-apenas-desbloquear-slot" style="width:100%; padding:10px; background:#27ae60; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:13px;">
                                    🔓 Apenas Desbloquear Horário (Deixar Livre)
                                </button>
                            </div>
                        ` : `
                            <div>
                                <div style="font-weight:bold; color:#333; margin-bottom:5px;">Motivo do Bloqueio:</div>
                                <select id="select-motivo-bloq" style="width:100%; padding:7px; margin-bottom:10px; border:1px solid #ccc; border-radius:5px; font-size:12px;">${optionsBloqHtml}</select>
                                <div style="font-weight:bold; color:#333; margin-bottom:5px;">Descrição / Justificativa (obrigatória para "Outro Motivo"):</div>
                                <textarea id="desc-motivo-bloq" rows="2" placeholder="Opcional (ou descreva se for Outro Motivo)..." style="width:100%; box-sizing:border-box; padding:7px; margin-bottom:12px; border:1px solid #ccc; border-radius:5px; font-size:12px;"></textarea>
                                <button type="button" id="btn-confirmar-bloq-unico" style="width:100%; padding:10px; background:#5d6d7e; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold; font-size:13px;">
                                    🔒 Confirmar Bloqueio deste Horário
                                </button>
                            </div>
                        `}
                    </div>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
            modal.querySelector('#fechar-modal-slot').onclick = () => overlay.remove();

            const tabAgendar = modal.querySelector('#tab-btn-agendar');
            const tabGerenciar = modal.querySelector('#tab-btn-gerenciar');
            const painelAgendar = modal.querySelector('#painel-tab-agendar');
            const painelGerenciar = modal.querySelector('#painel-tab-gerenciar');

            tabAgendar.onclick = () => {
                tabAgendar.style.borderBottomColor = '#1b7a46';
                tabAgendar.style.background = '#fff';
                tabAgendar.style.color = '#1b7a46';
                tabGerenciar.style.borderBottomColor = 'transparent';
                tabGerenciar.style.background = 'transparent';
                tabGerenciar.style.color = '#555';
                painelAgendar.style.display = 'block';
                painelGerenciar.style.display = 'none';
            };

            tabGerenciar.onclick = () => {
                tabGerenciar.style.borderBottomColor = '#5d6d7e';
                tabGerenciar.style.background = '#fff';
                tabGerenciar.style.color = '#2c3e50';
                tabAgendar.style.borderBottomColor = 'transparent';
                tabAgendar.style.background = 'transparent';
                tabAgendar.style.color = '#555';
                painelGerenciar.style.display = 'block';
                painelAgendar.style.display = 'none';
            };

            const selPacAgenda = modal.querySelector('#sel-paciente-agenda');
            const inpPront = modal.querySelector('#inp-pront-agendar');
            const inpNome = modal.querySelector('#inp-nome-agendar');

            obterRegistrosUltimas4SemanasESemanaAtual(false).then(lista4Sem => {
                if (!document.body.contains(modal) || !selPacAgenda) return;
                const valorAntes = selPacAgenda.value;
                const pacsPorProf = new Map();
                lista4Sem.forEach(r => {
                    if (!r.prontuario || !r.nome) return;
                    const prof = (r.profissional || 'OUTROS').toUpperCase();
                    if (!isModoLocalTodos() && prof !== profissionalAtivo) return;
                    if (!pacsPorProf.has(prof)) pacsPorProf.set(prof, new Map());
                    const mp = pacsPorProf.get(prof);
                    if (!mp.has(r.prontuario)) {
                        mp.set(r.prontuario, { nome: r.nome, ultData: r.data, ultHora: (r.hora || '').slice(0, 5) });
                    }
                });
                let total = 0;
                pacsPorProf.forEach(m => { total += m.size; });
                let html = `<option value="">-- Selecione um paciente (${total} nas últ. 4 semanas) --</option>`;
                Array.from(pacsPorProf.keys()).sort((a, b) => a.localeCompare(b)).forEach(prof => {
                    const arr = Array.from(pacsPorProf.get(prof).entries()).sort((a, b) => a[1].nome.localeCompare(b[1].nome));
                    if (isModoLocalTodos()) html += `<optgroup label="👤 ${prof}">`;
                    arr.forEach(([pront, info]) => {
                        const ultTxt = info.ultData ? ` • Últ: ${nomeDiaSemanaCurto(info.ultData)} ${info.ultData.slice(0, 5)} ${info.ultHora}` : '';
                        html += `<option value="${pront}" data-nome="${info.nome.replace(/"/g, '&quot;')}">${info.nome} (Pront: ${pront}${ultTxt})</option>`;
                    });
                    if (isModoLocalTodos()) html += `</optgroup>`;
                });
                selPacAgenda.innerHTML = html;
                if (valorAntes) selPacAgenda.value = valorAntes;
            });

            selPacAgenda.onchange = () => {
                const opt = selPacAgenda.options[selPacAgenda.selectedIndex];
                if (selPacAgenda.value) {
                    inpPront.value = selPacAgenda.value;
                    inpNome.value = opt?.dataset?.nome || '';
                }
            };

            let timerPront = null;
            const consultarProntDigitado = async () => {
                const p = inpPront.value.replace(/\D/g, '');
                if (!p) {
                    inpNome.value = '';
                    return;
                }
                inpNome.value = '⏳ Buscando prontuário...';
                try {
                    const nomeAchado = await obterNomePacientePorProntuarioGSUS(p);
                    inpNome.value = nomeAchado || '⚠️ Prontuário não encontrado';
                } catch (e) {
                    inpNome.value = '⚠️ Erro ao consultar prontuário';
                }
            };

            inpPront.addEventListener('input', () => {
                clearTimeout(timerPront);
                timerPront = setTimeout(consultarProntDigitado, 550);
            });
            inpPront.addEventListener('blur', consultarProntDigitado);

            const inpBuscaNome = modal.querySelector('#inp-busca-sist-nome');
            const inpBuscaDoc = modal.querySelector('#inp-busca-sist-doc');
            const btnBuscarSist = modal.querySelector('#btn-buscar-sist-pac');
            const divResSist = modal.querySelector('#res-busca-sist-pac');

            const executarBuscaSistema = async () => {
                const termoNome = inpBuscaNome.value.trim();
                const termoDoc = inpBuscaDoc.value.replace(/\D/g, '');
                if (!termoNome && !termoDoc) {
                    alert('Informe o nome ou o CPF/CNS do paciente para buscar no sistema.');
                    inpBuscaNome.focus();
                    return;
                }

                divResSist.innerHTML = `<div style="text-align:center; padding:10px; color:#165C9F;">⏳ Pesquisando na base do GSUS...</div>`;
                const filtro = { nome: termoNome };
                if (termoDoc.length === 11) filtro.cpf = termoDoc;
                else if (termoDoc.length > 11) filtro.cns = termoDoc;
                else if (termoDoc) filtro.prontuario = termoDoc;

                try {
                    const lista = await pesquisarPacientesNoSistemaGSUS(filtro);
                    if (lista.length === 0) {
                        divResSist.innerHTML = `<div style="text-align:center; padding:8px; color:#777; font-size:11px;">Nenhum paciente encontrado com esses dados.</div>`;
                        return;
                    }

                    divResSist.innerHTML = lista.map(p => `
                        <div class="item-pac-sist" data-pront="${p.prontuario}" data-nome="${p.nome}"
                             style="padding:6px 8px; border:1px solid #dce4ec; background:#fff; border-radius:4px; margin-bottom:4px; cursor:pointer; display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <div style="font-weight:bold; color:#165C9F; font-size:11px;">${p.nome}</div>
                                <div style="font-size:10px; color:#555;">Pront: <b>${p.prontuario}</b> • Nasc: ${p.nasc} • Mãe: ${p.mae}</div>
                            </div>
                            <span style="padding:3px 7px; background:#e8f6ee; color:#1b7a46; border-radius:4px; font-weight:bold; font-size:10px;">Selecionar</span>
                        </div>
                    `).join('');

                    divResSist.querySelectorAll('.item-pac-sist').forEach(row => {
                        row.onmouseover = () => row.style.background = '#eef5fc';
                        row.onmouseout = () => row.style.background = '#fff';
                        row.onclick = () => {
                            inpPront.value = row.dataset.pront;
                            inpNome.value = row.dataset.nome;
                            divResSist.innerHTML = `<div style="padding:6px 8px; background:#e8f6ee; color:#155d35; border-radius:4px; font-size:11px;">✅ Selecionado: <b>${row.dataset.nome}</b> (${row.dataset.pront})</div>`;
                        };
                    });
                } catch (err) {
                    divResSist.innerHTML = `<div style="color:#c0392b; font-size:11px; padding:6px;">Erro ao pesquisar pacientes no GSUS.</div>`;
                }
            };

            btnBuscarSist.onclick = executarBuscaSistema;
            inpBuscaNome.addEventListener('keydown', (e) => { if (e.key === 'Enter') executarBuscaSistema(); });
            inpBuscaDoc.addEventListener('keydown', (e) => { if (e.key === 'Enter') executarBuscaSistema(); });

            modal.querySelector('#btn-confirmar-agendamento-slot').onclick = async () => {
                const prontFinal = inpPront.value.replace(/\D/g, '');
                const obsFinal = modal.querySelector('#inp-obs-agendar').value.trim();
                if (!prontFinal) {
                    alert('Selecione ou informe o número de prontuário do paciente antes de agendar.');
                    inpPront.focus();
                    return;
                }

                modal.querySelector('#corpo-modal-slot').innerHTML = `
                    <div style="text-align:center; padding:30px 15px; color:#1b7a46; font-size:13px;">
                        ⏳ ${isBloqueado ? 'Desbloqueando horário e agendando' : 'Agendando'} paciente no GSUS...
                    </div>
                `;

                try {
                    await agendarPacienteNoGSUS(ofertaUnica, prontFinal, obsFinal);
                    overlay.remove();
                    renderizarAgenda();
                } catch (err) {
                    alert(`❌ Não foi possível concluir o agendamento:\n\n${err.message}`);
                    overlay.remove();
                    renderizarAgenda();
                }
            };

            const btnApenasDesbloq = modal.querySelector('#btn-apenas-desbloquear-slot');
            if (btnApenasDesbloq) {
                btnApenasDesbloq.onclick = async () => {
                    modal.querySelector('#corpo-modal-slot').innerHTML = `<div style="text-align:center; padding:25px; color:#27ae60;">⏳ Desbloqueando horário...</div>`;
                    const res = await desbloquearHorarioNoGSUS(ofertaUnica.codOfertaHorario);
                    overlay.remove();
                    if (res.ok) {
                        renderizarAgenda();
                    } else {
                        alert('❌ Não foi possível desbloquear este horário.');
                    }
                };
            }

            const btnBloqUnico = modal.querySelector('#btn-confirmar-bloq-unico');
            if (btnBloqUnico) {
                btnBloqUnico.onclick = async () => {
                    const codMotivo = modal.querySelector('#select-motivo-bloq').value;
                    const desc = modal.querySelector('#desc-motivo-bloq').value.trim();
                    if (codMotivo === '100' && !desc) {
                        alert('Para "Outro Motivo", informe uma breve descrição.');
                        return;
                    }
                    modal.querySelector('#corpo-modal-slot').innerHTML = `<div style="text-align:center; padding:25px; color:#5d6d7e;">⏳ Bloqueando horário...</div>`;
                    const res = await bloquearHorarioNoGSUS(ofertaUnica.codOfertaHorario, codMotivo, desc);
                    overlay.remove();
                    if (res.ok) {
                        renderizarAgenda();
                    } else {
                        alert(`❌ Erro ao bloquear:\n\n${res.msg}`);
                    }
                };
            }
        }

 // =========================================================================
        // QUESTIONÁRIO: PROGRAMA DE ATENÇÃO PÓS-OCORRÊNCIA DE POTENCIAL TRAUMÁTICO (FORM 365)
        // =========================================================================

        const POSTOS_GSUS_POR_FORCA = {
            'POLICIAL MILITAR': [
                'Aluno Soldado', 'Soldado', 'Cabo', '3º Sargento', '2º Sargento', '1º Sargento',
                'Subtenente', 'Cadete de 1º Ano', 'Cadete de 2º Ano', 'Cadete de 3º Ano',
                'Aspirante Oficial', '2º Tenente', '1º Tenente', 'Capitão', 'Major',
                'Tenente Coronel', 'Coronel', 'Aposentado'
            ],
            'BOMBEIRO MILITAR': [
                'Aluno Soldado', 'Soldado', 'Cabo', '3º Sargento', '2º Sargento', '1º Sargento',
                'Subtenente', 'Cadete de 1º Ano', 'Cadete de 2º Ano', 'Cadete de 3º Ano',
                'Aspirante Oficial', '2º Tenente', '1º Tenente', 'Capitão', 'Major',
                'Tenente Coronel', 'Coronel', 'Aposentado'
            ],
            'POLICIAL CIVIL': [
                'Delegado', 'Agente de Operações Policiais', 'Agente de Polícia Judiciária',
                'Papiloscopista', 'Aposentado'
            ],
            'POLICIAL PENAL': [
                'Policial Penal', 'Aposentado'
            ],
            'POLÍCIA CIENTÍFICA': [
                'Perito Criminal 40h', 'Perito Criminal 20h', 'Técnico de Perícia Oficial',
                'Aposentado'
            ],
            'QPPE': [
                'Agente Profissional', 'Agente de Execução', 'Agente de Apoio',
                'Aposentado'
            ]
        };

        const UNIDADES_BOMBEIROS_TRAUMA = [
            'Comando-Geral', '1°CRBM', '10º BBM', '11º BBM', '12º BBM', '13º BBM',
            '1ª CIBM', '1º BBM', '2°CRBM', '2ª CIBM', '2º BBM', '3°CRBM', '3ª CIBM',
            '3º BBM', '4° BBM', '4ª CIBM', '4º CRBM', '5ª CIBM', '5º BBM', '5º CRBM',
            '6ª CIBM', '6º BBM', '7º BBM', '8º BBM', '9º BBM', 'CCB', 'COBOM', 'COGER',
            'DIRETORIA DE APOIO LOGISTICO E FINANÇAS', 'DIRETORIA DE ATIVIDADES TÉCNICAS',
            'Diretoria de Pesoal', 'ESCOLA SUPERIOR DE BOMBEIROS MILITAR (ESBM)',
            'Estado-Maior', 'GOST', 'OPERAÇÕES AÉREAS',
            'À DISPOSIÇÃO DE OUTRO ÓRGÃO', 'APOSENTADO'
        ];

        const UNIDADES_CIVIL_TRAUMA = [
            '1.ª SUBDIVISÃO POLICIAL DE PARANAGUÁ', '10.ª SUBDIVISÃO POLICIAL DE LONDRINA',
            '11.ª SUBDIVISÃO POLICIAL DE CORNÉLIO PROCÓPIO', '12.ª SUBDIVISÃO POLICIAL DE JACAREZINHO',
            '13.ª SUBDIVISÃO POLICIAL DE PONTA GROSSA', '14.ª SUBDIVISÃO POLICIAL DE GUARAPUAVA',
            '15.ª SUBDIVISÃO POLICIAL DE CASCAVEL', '16.ª SUBDIVISÃO POLICIAL DE CAMPO MOURÃO',
            '17.ª SUBDIVISÃO POLICIAL DE APUCARANA', '18.ª SUBDIVISÃO POLICIAL DE TELÊMACO BORBA',
            '19.ª SUBDIVISÃO POLICIAL DE FRANCISCO BELTRÃO', '2.ª SUBDIVISÃO POLICIAL DE LARANJEIRAS DO SUL',
            '20.ª SUBDIVISÃO POLICIAL DE TOLEDO', '21.ª SUBDIVISÃO POLICIAL DE CIANORTE',
            '22.ª SUBDIVISÃO POLICIAL DE ARAPONGAS', '3.ª SUBDIVISÃO POLICIAL DE SÃO MATEUS DO SUL',
            '4.ª SUBDIVISÃO POLICIAL DE UNIÃO DA VITÓRIA', '5.ª SUBDIVISÃO POLICIAL DE PATO BRANCO',
            '6.ª SUBDIVISÃO POLICIAL DE FOZ DO IGUAÇU', '7.ª SUBDIVISÃO POLICIAL DE UMUARAMA',
            '8.ª SUBDIVISÃO POLICIAL DE PARANAVAÍ', '9.ª SUBDIVISÃO POLICIAL DE MARINGÁ',
            'AGÊNCIA DE INTELIGÊNCIA DA POLÍCIA CIVIL', 'CENTRO DE OPERAÇÕES POLICIAIS ESPECIAIS',
            'CORREGEDORIA DE ÁREA CENTRO', 'CORREGEDORIA DE ÁREA CENTRO-OESTE',
            'CORREGEDORIA DE ÁREA NOROESTE', 'CORREGEDORIA DE ÁREA NORTE',
            'CORREGEDORIA DE ÁREA OESTE', 'CORREGEDORIA DE ÁREA SUDESTE',
            'CORREGEDORIA GERAL DA POLÍCIA CIVIL', 'DELEGACIA DA MULHER DA CAPITAL',
            'DELEGACIA DA MULHER DE APUCARANA', 'DELEGACIA DA MULHER DE ARAPONGAS',
            'DELEGACIA DA MULHER DE ARAUCÁRIA', 'DELEGACIA DA MULHER DE CAMPO MOURÃO',
            'DELEGACIA DA MULHER DE CASCAVEL', 'DELEGACIA DA MULHER DE CIANORTE',
            'DELEGACIA DA MULHER DE CORNELIO PROCÓPIO', 'DELEGACIA DA MULHER DE FOZ DO IGUAÇU',
            'DELEGACIA DA MULHER DE FRANCISCO BELTRÃO', 'DELEGACIA DA MULHER DE GUARAPUAVA',
            'DELEGACIA DA MULHER DE JACAREZINHO', 'DELEGACIA DA MULHER DE LONDRINA',
            'DELEGACIA DA MULHER DE MARINGÁ', 'DELEGACIA DA MULHER DE PARANAVAÍ',
            'DELEGACIA DA MULHER DE PATO BRANCO', 'DELEGACIA DA MULHER DE PONTA GROSSA',
            'DELEGACIA DA MULHER DE TOLEDO', 'DELEGACIA DA MULHER DE UMUARAMA',
            'DELEGACIA DA MULHER DE UNIÃO DA VITÓRIA',
            'DELEGACIA DA MULHER E DO ADOLESCENTE DE SÃO JOSÉ DOS PINHAIS',
            'DELEGACIA DO ADOLESCENTE CAPITAL', 'DEPARTAMENTO DA POLÍCIA CIVIL',
            'DIVISÃO DE CRIMES CONTRA O PATRIMÔNIO', 'DIVISÃO DE HOMICÍDIOS E PROTEÇÃO À PESSOA',
            'DIVISÃO DE INFRAESTRUTURA', 'DIVISÃO DE INVESTIGAÇÕES CRIMINAIS',
            'DIVISÃO DE POLÍCIA ESPECIALIZADA', 'DIVISÃO DE POLÍCIA METROPOLITANA',
            'DIVISÃO ESTADUAL DE COMBATE À CORRUPÇÃO', 'DIVISÃO ESTADUAL DE NARCÓTICOS',
            'DIVISÃO POLICIAL DA CAPITAL', 'ESCOLA SUPERIOR DE POLÍCIA CIVIL',
            'INSTITUTO DE IDENTIFICAÇÃO DO PARANÁ', 'NÚCLEO DE COMBATE AOS CIBERCRIMES',
            'NÚCLEO DE PROTEÇÃO À CRIANÇA E AO ADOLESCENTE VÍTIMAS DE CRIMES',
            'NÚCLEO DE PROTEÇÃO À CRIANÇA E AO ADOLESCENTE VÍTIMAS DE CRIMES DE CASCAVEL',
            'NÚCLEO DE PROTEÇÃO À CRIANÇA E AO ADOLESCENTE VÍTIMAS DE CRIMES DE FOZ DO IGUAÇU',
            'NÚCLEO DE PROTEÇÃO À CRIANÇA E AO ADOLESCENTE VÍTIMAS DE CRIMES DE LONDRINA',
            'NÚCLEO DE PROTEÇÃO À CRIANÇA E AO ADOLESCENTE VÍTIMAS DE CRIMES DE MARINGÁ',
            'NÚCLEO DE PROTEÇÃO À CRIANÇA E AO ADOLESCENTE VÍTIMAS DE CRIMES DE PARANAGUÁ',
            'NÚCLEO DE PROTEÇÃO À CRIANÇA E AO ADOLESCENTE VÍTIMAS DE CRIMES DE PONTA GROSSA',
            'SITUAÇÕES DIVERSAS', 'TÁTICO INTEGRADO DE GRUPOS DE REPRESSÃO ESPECIAL',
            'À DISPOSIÇÃO DE OUTRO ÓRGÃO', 'APOSENTADO'
        ];

        const UNIDADES_PENAL_TRAUMA = [
            'CADEIA PÚBLICA DE ALTO PARANÁ', 'CADEIA PÚBLICA DE ANDIRÁ', 'CADEIA PÚBLICA DE APUCARANA',
            'CADEIA PÚBLICA DE ARAPOTI', 'CADEIA PÚBLICA DE ARAUCÁRIA', 'CADEIA PÚBLICA DE ASSAÍ',
            'CADEIA PÚBLICA DE ASSIS CHATEAUBRIAND', 'CADEIA PÚBLICA DE ASTORGA',
            'CADEIA PÚBLICA DE BANDEIRANTES', 'CADEIA PÚBLICA DE CAMBARÁ', 'CADEIA PÚBLICA DE CAMBÉ',
            'CADEIA PÚBLICA DE CAMPINA DA LAGOA', 'CADEIA PÚBLICA DE CAMPO LARGO',
            'CADEIA PÚBLICA DE CAMPO MOURÃO', 'CADEIA PÚBLICA DE CAMPO MOURÃO II',
            'CADEIA PÚBLICA DE CAPANEMA', 'CADEIA PÚBLICA DE CARLÓPOLIS', 'CADEIA PÚBLICA DE CASCAVEL',
            'CADEIA PÚBLICA DE CASTRO', 'CADEIA PÚBLICA DE CIANORTE', 'CADEIA PÚBLICA DE COLOMBO',
            'CADEIA PÚBLICA DE COLORADO', 'CADEIA PÚBLICA DE CORBÉLIA',
            'CADEIA PÚBLICA DE CORNÉLIO PROCÓPIO', 'CADEIA PÚBLICA DE CURITIBA - CIC',
            'CADEIA PÚBLICA DE DOIS VIZINHOS', 'CADEIA PÚBLICA DE ENGENHEIRO BELTRÃO',
            'CADEIA PÚBLICA DE FAXINAL', 'CADEIA PÚBLICA DE FOZ DO IGUAÇU',
            'CADEIA PÚBLICA DE FRANCISCO BELTRÃO', 'CADEIA PÚBLICA DE GOIOERÊ',
            'CADEIA PÚBLICA DE GUARAPUAVA', 'CADEIA PÚBLICA DE GUARATUBA', 'CADEIA PÚBLICA DE IBAITI',
            'CADEIA PÚBLICA DE IBIPORÃ', 'CADEIA PÚBLICA DE IPORÃ', 'CADEIA PÚBLICA DE IRATI',
            'CADEIA PÚBLICA DE IVAIPORÃ', 'CADEIA PÚBLICA DE JACAREZINHO',
            'CADEIA PÚBLICA DE JAGUARIAÍVA', 'CADEIA PÚBLICA DE JANDAIA DO SUL',
            'CADEIA PÚBLICA DE LARANJEIRAS DO SUL', 'CADEIA PÚBLICA DE LOANDA',
            'CADEIA PÚBLICA DE LONDRINA FEMININA', 'CADEIA PÚBLICA DE LONDRINA MASCULINA',
            'CADEIA PÚBLICA DE MANDAGUAÇU', 'CADEIA PÚBLICA DE MANDAGUARI',
            'CADEIA PÚBLICA DE MANOEL RIBAS', 'CADEIA PÚBLICA DE MARECHAL CÂNDIDO RONDON',
            'CADEIA PÚBLICA DE MARIALVA', 'CADEIA PÚBLICA DE MARINGÁ - 9º DISTRITO',
            'CADEIA PÚBLICA DE MATINHOS', 'CADEIA PÚBLICA DE MEDIANEIRA',
            'CADEIA PÚBLICA DE NOVA ESPERANÇA', 'CADEIA PÚBLICA DE NOVA LONDRINA',
            'CADEIA PÚBLICA DE ORTIGUEIRA', 'CADEIA PÚBLICA DE PALMAS', 'CADEIA PÚBLICA DE PALOTINA',
            'CADEIA PÚBLICA DE PARANACITY', 'CADEIA PÚBLICA DE PARANAGUÁ',
            'CADEIA PÚBLICA DE PARANAVAÍ', 'CADEIA PÚBLICA DE PATO BRANCO', 'CADEIA PÚBLICA DE PINHÃO',
            'CADEIA PÚBLICA DE PITANGA', 'CADEIA PÚBLICA DE PORECATU',
            'CADEIA PÚBLICA DE PRUDENTÓPOLIS', 'CADEIA PÚBLICA DE QUEDAS DO IGUAÇU',
            'CADEIA PÚBLICA DE RESERVA', 'CADEIA PÚBLICA DE RIO BRANCO DO SUL',
            'CADEIA PÚBLICA DE RIO NEGRO', 'CADEIA PÚBLICA DE ROLÂNDIA',
            'CADEIA PÚBLICA DE SANTO ANTÔNIO DA PLATINA', 'CADEIA PÚBLICA DE SANTO ANTÔNIO DO SUDOESTE',
            'CADEIA PÚBLICA DE SÃO MATEUS DO SUL', 'CADEIA PÚBLICA DE SARANDI',
            'CADEIA PÚBLICA DE SENGÉS', 'CADEIA PÚBLICA DE TELÊMACO BORBA',
            'CADEIA PÚBLICA DE TOLEDO', 'CADEIA PÚBLICA DE UMUARAMA',
            'CADEIA PÚBLICA DE UNIÃO DA VITÓRIA', 'CADEIA PÚBLICA DE WENCESLAU BRAZ',
            'CADEIA PÚBLICA HILDEBRANDO DE SOUZA', 'CADEIA PÚBLICA LAUDEMIR NEVES',
            'CASA DE CUSTÓDIA DE CURITIBA', 'CASA DE CUSTÓDIA DE LONDRINA',
            'CASA DE CUSTÓDIA DE MARINGÁ', 'CASA DE CUSTÓDIA DE PIRAQUARA',
            'CASA DE CUSTODIA DE SÃO JOSÉ DOS PINHAIS', 'CENTRAL DE TRANSPORTE - REGIÃO 1',
            'CENTRAL DE TRANSPORTE - REGIÃO 2', 'CENTRAL DE TRANSPORTE - REGIÃO 4',
            'CENTRAL DE TRANSPORTE - REGIÃO 6', 'CENTRAL DE TRANSPORTE - REGIÃO 8',
            'CENTRAL DE TRANSPORTE - REGIÃO 9', 'CENTRO DE REGIME SEMIABERTO DA LAPA',
            'CENTRO DE REINTEGRAÇÃO SOCIAL DE LONDRINA',
            'COLÔNIA PENAL AGROINDUSTRIAL DO ESTADO DO PARANÁ',
            'COLÔNIA PENAL INDUSTRIAL DE MARINGÁ', 'COMPLEXO MÉDICO PENAL DO PARANÁ',
            'COMPLEXO SOCIAL DE CAMPO MOURÃO', 'COORDENAÇÃO REGIONAL - 1ª REGIONAL - CURITIBA',
            'COORDENAÇÃO REGIONAL - 2ª REGIONAL - PONTA GROSSA',
            'COORDENAÇÃO REGIONAL - 3ª REGIONAL - GUARAPUAVA',
            'COORDENAÇÃO REGIONAL - 4ª REGIONAL - LONDRINA',
            'COORDENAÇÃO REGIONAL - 5ª REGIONAL - MARINGÁ',
            'COORDENAÇÃO REGIONAL - 6ª REGIONAL - UMUARAMA',
            'COORDENAÇÃO REGIONAL - 7ª REGIONAL - FRANCISCO BELTRÃO',
            'COORDENAÇÃO REGIONAL - 8ª REGIONAL - CASCAVEL',
            'COORDENAÇÃO REGIONAL - 9ª REGIONAL - FOZ DO IGUAÇU',
            'DEPARTAMENTO PENITENCIÁRIO', 'DEPARTAMENTO PENITENCIÁRIO - LICENÇA',
            'DISTRITO POLICIAL DE LONDRINA', 'DIVISÃO DE OPERAÇÃO DE SEGURANÇA - CASCAVEL',
            'DIVISÃO DE OPERAÇÃO DE SEGURANÇA - CURITIBA',
            'DIVISÃO DE OPERAÇÃO DE SEGURANÇA - FOZ DO IGUAÇU',
            'DIVISÃO DE OPERAÇÃO DE SEGURANÇA - GUARAPUAVA',
            'DIVISÃO DE OPERAÇÃO DE SEGURANÇA - LONDRINA',
            'DIVISÃO DE OPERAÇÃO DE SEGURANÇA - MARINGÁ',
            'DIVISÃO DE OPERAÇÃO DE SEGURANÇA - PONTA GROSSA',
            'DIVISÃO DE OPERAÇÃO DE SEGURANÇA-FRANCISCO BELTRÃO',
            'ESCRITÓRIO SOCIAL DE CURITIBA', 'ESCOLA DE FORMAÇÃO E APERFEIÇOAMENTO PENITENCIÁRIO',
            'ESCRITÓRIO SOCIAL DE FOZ DO IGUAÇU', 'ESCRITÓRIO SOCIAL DE FRANCISCO BELTRÃO',
            'ESCRITÓRIO SOCIAL DE GUARAPUAVA', 'ESCRITÓRIO SOCIAL DE MARINGÁ',
            'ESCRITÓRIO SOCIAL DE PONTA GROSSA', 'PATRONATO PENITENCIÁRIO DE CASCAVEL',
            'PATRONATO PENITENCIÁRIO DE LONDRINA', 'PATRONATO PENITENCIÁRIO DE TOLEDO',
            'PATRONATO PENITENCIÁRIO DO PARANÁ', 'PENIT. CENTRAL DO ESTADO - UNIDADE DE PROGRESSÃO',
            'PENIT. CENTRAL DO ESTADO II - UNIDADE DE SEGURANÇA',
            'PENIT. EST. DE GUARAPUAVA - UNIDADE DE PROGRESSÃO',
            'PENIT. EST. DE PONTA GROSSA - UNID. DE PROGRESSÃO',
            'PENIT. EST. DE PONTA GROSSA - UNID. DE SEGURANÇA',
            'PENIT. EST. DE PONTA GROSSA II-U.S.LODEVAL SANTOS',
            'PENIT. FEM. DE FOZ DO IGUAÇU - UNID. DE PROGRESSÃO',
            'PENIT. IND. MARCELO PINHEIRO - UNID. DE PROGRESSÃO',
            'PENITENCIÁRIA ESTADUAL DE CRUZEIRO DO OESTE',
            'PENITENCIÁRIA ESTADUAL DE FOZ DO IGUAÇU',
            'PENITENCIÁRIA ESTADUAL DE FOZ DO IGUAÇU II',
            'PENITENCIÁRIA ESTADUAL DE FOZ DO IGUAÇU III',
            'PENITENCIARIA ESTADUAL DE FOZ DO IGUAÇU IV',
            'PENITENCIÁRIA ESTADUAL DE FRANCISCO BELTRÃO',
            'PENITENCIARIA ESTADUAL DE GUAÍRA', 'PENITENCIÁRIA ESTADUAL DE LONDRINA',
            'PENITENCIÁRIA ESTADUAL DE LONDRINA II', 'PENITENCIARIA ESTADUAL DE LONDRINA III',
            'PENITENCIÁRIA ESTADUAL DE MARINGÁ', 'PENITENCIÁRIA ESTADUAL DE PIRAQUARA',
            'PENITENCIÁRIA ESTADUAL DE PIRAQUARA II',
            'PENITENCIÁRIA ESTADUAL THIAGO BORGES DE CARVALHO',
            'PENITENCIÁRIA FEMININA DO PARANÁ',
            'PENITENCIÁRIA FEMININA DO PARANÁ II - C.I.S.P.',
            'PENITENCIÁRIA INDUSTRIAL DE GUARAPUAVA',
            'À DISPOSIÇÃO DE OUTRO ÓRGÃO', 'APOSENTADO'
        ];

        const UNIDADES_PM_TRAUMA = [
            '1° COLÉGIO DA POLÍCIA MILITAR DO PARANÁ', '1° CRPM', '1°BPM', '10ª CIPM',
            '10º BPM', '11ª CIPM', '11º BPM', '12ª CIPM', '12ºBPM', '13º BPM', '14º BPM',
            '15° BPM', '16° BPM', '17° BPM', '18º BPM', '19º BPM', '1ª ESFAEP',
            '2° COLÉGIO DA POLÍCIA MILITAR DO PARANÁ', '2° CRPM', '20º BPM', '21º BPM',
            '22º BPM', '23º BPM', '24º BPM', '25º BPM', '26º BPM', '27º BPM', '28º BPM',
            '29º BPM', '2ª ESFAEP', '2º BPM', '3° COLÉGIO DA POLÍCIA MILITAR DO PARANÁ',
            '3° CRPM', '30° BPM', '31° BPM', '32° BPM', '33° BPM', '34° BPM', '3ª CIPM',
            '3ª ESFAEP', '3º BPM', '4° COLÉGIO DA POLÍCIA MILITAR DO PARANÁ', '4° CRPM',
            '4º BPM', '5° COLÉGIO DA POLÍCIA MILITAR DO PARANÁ', '5° CRPM', '5ª CIPM',
            '5º BPM', '6° COLÉGIO DA POLÍCIA MILITAR DO PARANÁ', '6° CRPM', '6ª CIPM',
            '6º BPM', '7° COLÉGIO DA POLÍCIA MILITAR DO PARANÁ', '7° CRPM', '7ª CIPM',
            '7º BPM', '8ª CIPM', '8º BPM', '9ª CIPM', '9º BPM', 'AJUDANCIA – CCS', 'APMG',
            'BATALHÃO DE OPERAÇÕES COM CÃES - BOC', 'BOPE', 'BPAMB', 'BPCHOQUE', 'BPEC',
            'BPFRON', 'BPMOA', 'BPROCAM', 'BPRONE', 'BPRV', 'BPTRAN', 'CASA MILITAR',
            'CENTRO DE ATENDIMENTO BIOPISSICOSSOCIAL (CAB)',
            'CENTRO DE COMPRAS E LICITAÇÕES (CCL)', 'CENTRO DE COMUNICAÇÃO SOCIAL (CCS)',
            'CENTRO DE CONTROLE PATRIMONIAL (CCP)', 'CENTRO DE EDUCAÇÃO FÍSICA E DESPORTOS (CEFID)',
            'CENTRO DE INFRAESTRUTURA E GERENCIAMENTO DE DADOS(CIGD)',
            'CENTRO DE RECRUTAMENTO E SELEÇÃO (CRS)', 'CENTRO DE SISTEMAS DE INFORMAÇÃO (CSI)',
            'CENTRO DE TELECOMUNICAÇÕES (CETEL)', 'CENTRO ODONTOLÓGICO DA PM (COPM)',
            'CENTRO VETERINÁRIO (CVET)', 'COGER', 'COLÉGIOS DA POLÍCIA MILITAR (CPMs)',
            'COMANDO DE MISSÕES ESPECIAIS', 'COMANDO DE POLICIAMENTO ESPECIALIZADO',
            'COMANDO-GERAL', 'COPOM', 'DIRETORIA APOIO LOGISTICO E FINANÇAS',
            'DIRETORIA DE EDUCAÇÃO CORPORATIVA (DEC)', 'DIRETORIA DE GESTÃO DE PESSOAS (DGP)',
            'DIRETORIA DE INTELIGÊNCIA (DINT)', 'DIRETORIA DE PROJETOS (DPROJ)',
            'DIRETORIA DE SAÚDE', 'DIRETORIA DE SAÚDE – HPM',
            'DIRETORIA DE TECNOLOGIA E INOVAÇÃO (DTI)', 'ESTADO MAIOR',
            'GABINETE CMD GERAL', 'GABINETE DE GESTÃO OPERACIONAL (GGOP)',
            'HOSPITAL DA POLÍCIA MILITAR (HPM)', 'RPMON', 'SEÇÃO DE ANÁLISE DE DADOS (SEAD)',
            'SEÇÃO DE PLANEJAMENTO E OPERAÇÕES (SEPOP)',
            'SEÇÃO DE POLÍCIA COMUNITÁRIA E DIREITOS HUMANOS (SEPCDH)', 'SESP',
            'À DISPOSIÇÃO DE OUTRO ÓRGÃO', 'APOSENTADO'
        ];

        const UNIDADES_CIENTIFICA_TRAUMA = [
            'UETC Apucarana', 'UETC Campo Mourão', 'UETC Cascavel',
            'UETC Curitiba - Tarumã', 'UETC Curitiba - Visconde', 'UETC Foz do Iguaçu',
            'UETC Francisco Beltrão', 'UETC Guarapuava', 'UETC Ivaiporã',
            'UETC Jacarezinho', 'UETC Londrina', 'UETC Maringá', 'UETC Paranaguá',
            'UETC Paranavaí', 'UETC Pato Branco', 'UETC Ponta Grossa',
            'UETC Telêmaco Borba', 'UETC Toledo', 'UETC Umuarama', 'UETC União da Vitória',
            'À DISPOSIÇÃO DE OUTRO ÓRGÃO', 'APOSENTADO'
        ];

        const UNIDADES_TODAS_TRAUMA = Array.from(new Set([
            ...UNIDADES_PM_TRAUMA,
            ...UNIDADES_BOMBEIROS_TRAUMA,
            ...UNIDADES_CIVIL_TRAUMA,
            ...UNIDADES_PENAL_TRAUMA,
            ...UNIDADES_CIENTIFICA_TRAUMA
        ]));

        const UNIDADES_GSUS_POR_FORCA = {
            'POLICIAL MILITAR': UNIDADES_PM_TRAUMA,
            'BOMBEIRO MILITAR': UNIDADES_BOMBEIROS_TRAUMA,
            'POLICIAL CIVIL': UNIDADES_CIVIL_TRAUMA,
            'POLICIAL PENAL': UNIDADES_PENAL_TRAUMA,
            'POLÍCIA CIENTÍFICA': UNIDADES_CIENTIFICA_TRAUMA,
            'QPPE': UNIDADES_TODAS_TRAUMA
        };

        function obterUnidadesPorForcaTrauma_(forcaValor) {
            const raw = String(forcaValor || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
            if (!raw || raw === 'QPPE') return UNIDADES_TODAS_TRAUMA;
            if (raw.includes('BOMBEIR')) return UNIDADES_BOMBEIROS_TRAUMA;
            if (raw.includes('CIVIL')) return UNIDADES_CIVIL_TRAUMA;
            if (raw.includes('PENAL')) return UNIDADES_PENAL_TRAUMA;
            if (raw.includes('CIENTIFIC')) return UNIDADES_CIENTIFICA_TRAUMA;
            if (raw.includes('MILITAR')) return UNIDADES_PM_TRAUMA;
            return UNIDADES_TODAS_TRAUMA;
        }

        function normalizarCargoPortalParaOpcaoGSUS_(cargoBruto, forcaEscolhida = '') {
            const c = String(cargoBruto || '').trim();
            if (!c) return '';
            const norm = c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
            if (norm.includes('aposentad')) return 'Aposentado';
            if (norm.includes('aluno') && norm.includes('soldado')) return 'Aluno Soldado';
            if (norm.startsWith('soldado')) return 'Soldado';
            if (norm.includes('tenente') && norm.includes('coronel')) return 'Tenente Coronel';
            if (norm.includes('delegad')) return 'Delegado';
            if (norm.includes('papiloscop')) return 'Papiloscopista';
            if (norm.includes('policia') && norm.includes('judiciaria')) return 'Agente de Polícia Judiciária';
            if (norm.includes('operacoes') && norm.includes('policiais')) return 'Agente de Operações Policiais';
            if (norm.includes('policial') && norm.includes('penal')) return 'Policial Penal';
            if (norm.includes('tecnico') && norm.includes('pericia')) return 'Técnico de Perícia Oficial';
            if (norm.includes('perito')) {
                if (norm.includes('20')) return 'Perito Criminal 20h';
                return 'Perito Criminal 40h';
            }
            const listaForca = POSTOS_GSUS_POR_FORCA[forcaEscolhida] || [];
            const exato = listaForca.find(p => p.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/-/g, ' ') === norm.replace(/-/g, ' '));
            return exato || c;
        }

        function instalarDropdownPesquisavelTrauma_(inputEl, btnSetaEl, menuEl, obterListaFn) {
            if (!inputEl || !menuEl) return;

            const normSimples = (s) => String(s || '')
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/[º°ª.\-]/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();

            const posicionarMenu = () => {
                const rect = inputEl.getBoundingClientRect();
                const largura = Math.max(rect.width, 280);
                let left = rect.left;
                if (left + largura > window.innerWidth - 10) {
                    left = Math.max(10, window.innerWidth - largura - 10);
                }
                const espacoAbaixo = window.innerHeight - rect.bottom - 12;
                const alturaMax = Math.max(140, Math.min(260, espacoAbaixo));

                menuEl.style.position = 'fixed';
                menuEl.style.left = `${left}px`;
                menuEl.style.top = `${rect.bottom + 3}px`;
                menuEl.style.width = `${largura}px`;
                menuEl.style.maxHeight = `${alturaMax}px`;
                menuEl.style.zIndex = '2147483647';
            };

            const renderizarItens = (filtrarPorTexto = false) => {
                const listaBruta = obterListaFn();
                const lista = Array.isArray(listaBruta) ? listaBruta : [];
                const termo = filtrarPorTexto ? normSimples(inputEl.value) : '';
                const filtrados = termo
                    ? lista.filter(item => normSimples(item).includes(termo))
                    : lista;

                if (filtrados.length === 0) {
                    menuEl.innerHTML = `<div style="padding:8px 10px; font-size:11.5px; color:#64748b;">Nenhuma opção encontrada</div>`;
                    return;
                }

                const valorAtualNorm = normSimples(inputEl.value);
                menuEl.innerHTML = filtrados.map(item => {
                    const ativo = valorAtualNorm && normSimples(item) === valorAtualNorm;
                    return `<div class="gsus-dd-item-tr" data-val="${String(item).replace(/"/g, '&quot;')}"
                        style="padding:6px 10px; font-size:11.5px; cursor:pointer; border-bottom:1px solid #f1f5f9; background:${ativo ? '#dbeafe' : '#fff'}; color:${ativo ? '#0f3d6e' : '#1e293b'}; font-weight:${ativo ? '700' : '400'};">
                        ${item}
                    </div>`;
                }).join('');

                menuEl.querySelectorAll('.gsus-dd-item-tr').forEach(div => {
                    div.onmouseover = () => { if (normSimples(div.dataset.val) !== valorAtualNorm) div.style.background = '#f1f5f9'; };
                    div.onmouseout = () => { if (normSimples(div.dataset.val) !== valorAtualNorm) div.style.background = '#fff'; };
                    div.onmousedown = (ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        inputEl.value = div.dataset.val;
                        menuEl.style.display = 'none';
                        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
                    };
                });
            };

            const abrirMenuCompleto = () => {
                document.querySelectorAll('.gsus-menu-drop-trauma').forEach(m => { if (m !== menuEl) m.style.display = 'none'; });
                posicionarMenu();
                renderizarItens(false);
                menuEl.style.display = 'block';
            };

            inputEl.addEventListener('mousedown', (ev) => {
                ev.stopPropagation();
                abrirMenuCompleto();
            });
            inputEl.addEventListener('focus', abrirMenuCompleto);
            inputEl.addEventListener('input', () => {
                posicionarMenu();
                renderizarItens(true);
                menuEl.style.display = 'block';
            });
            inputEl.addEventListener('blur', () => {
                setTimeout(() => { menuEl.style.display = 'none'; }, 160);
            });

            if (btnSetaEl) {
                btnSetaEl.onmousedown = (ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    if (menuEl.style.display === 'block') {
                        menuEl.style.display = 'none';
                    } else {
                        abrirMenuCompleto();
                        inputEl.focus();
                    }
                };
            }
        }

        const DADOS_QUESTIONARIO_TRAUMA = {
            categoriasSintomas: [
                {
                    id: 'reatividade',
                    titulo: '1.1 Reatividade (Alerta)',
                    cor: '#b9770e',
                    itens: [
                        { name: '16153', sim: '73932-false-16153', nao: '73933-false-16153', texto: 'Estado de alerta alterado (inquietação física e psicológica)' },
                        { name: '16154', sim: '73934-false-16154', nao: '73935-false-16154', texto: 'Alteração do sono (Dificuldade em iniciar e manter o sono)' },
                        { name: '16156', sim: '73938-false-16156', nao: '73939-false-16156', texto: 'Hipervigilância (sentir-se “ligado” o tempo todo)' },
                        { name: '16157', sim: '73940-false-16157', nao: '73941-false-16157', texto: 'Irritabilidade ou surtos de raiva (com pouca provocação)' },
                        { name: '16158', sim: '73942-false-16158', nao: '73943-false-16158', texto: 'Resposta de sobressalto exagerada (assustar-se facilmente)' },
                        { name: '16159', sim: '73944-false-16159', nao: '73945-false-16159', texto: 'Dificuldade de concentração' }
                    ]
                },
                {
                    id: 'intrusao',
                    titulo: '1.2 Intrusão (Reexperiência)',
                    cor: '#922b21',
                    itens: [
                        { name: '16161', sim: '73946-false-16161', nao: '73947-false-16161', texto: 'Flashbacks do Evento (sentir como se o evento estivesse ocorrendo de novo)' },
                        { name: '16162', sim: '73948-false-16162', nao: '73949-false-16162', texto: 'Pesadelos recorrentes sobre o fato' },
                        { name: '16163', sim: '73950-false-16163', nao: '73951-false-16163', texto: 'Lembranças intrusivas e involuntárias durante o dia' },
                        { name: '16164', sim: '73952-false-16164', nao: '73953-false-16164', texto: 'Sofrimento psicológico intenso quando exposto a gatilhos (sons, locais, cheiros)' },
                        { name: '16165', sim: '73954-false-16165', nao: '73955-false-16165', texto: 'Reação fisiológica a gatilhos (suor, taquicardia ao ouvir sirenes/tiros)' }
                    ]
                },
                {
                    id: 'evitacao',
                    titulo: '1.3 Evitação e Cognição Negativa',
                    cor: '#1f618d',
                    itens: [
                        { name: '16167', sim: '73956-false-16167', nao: '73957-false-16167', texto: 'Evitação de pensamentos/sentimentos relacionados ao trauma' },
                        { name: '16173', sim: '73968-false-16173', nao: '73969-false-16173', texto: 'Evitação de fatores externos (pessoas, lugares ou conversas que lembram o fato)' },
                        { name: '16169', sim: '73960-false-16169', nao: '73961-false-16169', texto: 'Isolamento social ou afastamento de pessoas queridas' },
                        { name: '16170', sim: '73962-false-16170', nao: '73963-false-16170', texto: 'Desânimo / Desvitalização (perda de interesse em atividades que gostava)' },
                        { name: '16171', sim: '73964-false-16171', nao: '73965-false-16171', texto: 'Embotamento Afetivo (incapacidade de sentir felicidade ou amor)' },
                        { name: '16172', sim: '73966-false-16172', nao: '73967-false-16172', texto: 'Crenças negativas persistentes (ex: “Eu sou ruim”, "Ninguém é confiável")' },
                        { name: '16174', sim: '73970-false-16174', nao: '73971-false-16174', texto: 'Autoacusações ou culpa excessiva pelo ocorrido' }
                    ]
                },
                {
                    id: 'dissociacao',
                    titulo: '1.4 Dissociação e Sintomas Físicos',
                    cor: '#6c3483',
                    itens: [
                        { name: '16176', sim: '73972-false-16176', nao: '73973-false-16176', texto: 'Despersonalização (sentir-se fora do próprio corpo)' },
                        { name: '16177', sim: '73974-false-16177', nao: '73975-false-16177', texto: 'Desrealização (o mundo ao redor parece irreal ou como um sonho)' },
                        { name: '16178', sim: '73976-false-16178', nao: '73977-false-16178', texto: 'Amnésia Dissociativa (incapacidade de lembrar detalhes importantes do evento)' },
                        { name: '16179', sim: '73978-false-16179', nao: '73979-false-16179', texto: 'Taquicardia / Palpitação' },
                        { name: '16180', sim: '73980-false-16180', nao: '73981-false-16180', texto: 'Sudorese / Tremores' },
                        { name: '16181', sim: '73982-false-16181', nao: '73983-false-16181', texto: 'Sensação de falta de ar ou sufocamento' },
                        { name: '16182', sim: '73984-false-16182', nao: '73985-false-16182', texto: 'Tensão e dores musculares' },
                        { name: '16183', sim: '73986-false-16183', nao: '73987-false-16183', texto: 'Dores de cabeça tensionais' },
                        { name: '16184', sim: '73988-false-16184', nao: '73989-false-16184', texto: 'Alteração de apetite' },
                        { name: '16185', sim: '73990-false-16185', nao: '73991-false-16185', texto: 'Angústia / Ansiedade generalizada' },
                        { name: '16186', sim: '73992-false-16186', nao: '73993-false-16186', texto: 'Sensação de estar sendo seguido' },
                        { name: '16187', sim: '73994-false-16187', nao: '73995-false-16187', texto: 'Medo infundado de represália (paranoia sem evidência)' }
                    ]
                }
            ],
            tiposOcorrencia: [
                { name: '16201', sim: '74002-false-16201', nao: '74003-false-16201', texto: 'Ocorrência envolvendo confronto armado ou disparo de arma de fogo por qualquer das partes durante a intervenção policial, independentemente da existência de pessoas atingidas, abrangendo os policiais militares diretamente envolvidos nas circunstâncias do evento;' },
                { name: '16202', sim: '74004-false-16202', nao: '74005-false-16202', texto: 'Ocorrência em que o policial militar, no exercício ou em razão da função, seja submetido à tentativa de homicídio, emboscada, privação de liberdade mediante violência ou grave ameaça, agressão potencialmente letal ou outra situação que represente ameaça concreta à sua vida ou risco de lesão física grave, independentemente da ocorrência de lesão;' },
                { name: '16203', sim: '74006-false-16203', nao: '74007-false-16203', texto: 'Ocorrência em que o policial militar presencie diretamente a morte violenta, situação de ameaça concreta de morte ou lesão física grave de outro policial militar, no exercício ou em razão da função;' },
                { name: '16204', sim: '74008-false-16204', nao: '74009-false-16204', texto: 'Ocorrência envolvendo acidente de viatura policial, quando resultar em capotamento, colisão de elevada gravidade, lesão física grave, situação de risco concreto de morte, óbito no local, ou lesão grave para policial militar envolvido;' },
                { name: '16205', sim: '74010-false-16205', nao: '74011-false-16205', texto: 'Ocorrência envolvendo embarcação policial ou operação aquática em que o policial militar seja submetido a risco concreto de morte ou afogamento, incluindo naufrágio, colisão, queda na água, pane crítica ou condições ambientais que, pelas circunstâncias do evento, representem ameaça efetiva à sua vida ou integridade física;' },
                { name: '16206', sim: '74012-false-16206', nao: '74013-false-16206', texto: 'Ocorrência envolvendo aeronave policial ou operação aerotransportada com risco concreto de morte aos policiais militares tripulantes, incluindo pane grave, perda de controle, pouso forçado, evacuação de emergência, colisão ou queda da aeronave;' },
                { name: '16207', sim: '74014-false-16207', nao: '74015-false-16207', texto: 'Ocorrência em que o policial militar participe diretamente do atendimento, resgate ou recuperação de vítima de acidente ou outro evento com morte, lesão física grave ou exposição a condições extremas de destruição corporal;' },
                { name: '16208', sim: '74016-false-16208', nao: '74017-false-16208', texto: 'Ocorrência em que o policial militar seja diretamente exposto a múltiplas vítimas fatais, cadáveres ou restos mortais humanos em condições de elevada gravidade, inclusive em situações de recuperação, remoção ou manejo decorrentes da atividade policial;' },
                { name: '16209', sim: '74018-false-16209', nao: '74019-false-16209', texto: 'Ocorrência em que o policial militar participe diretamente do atendimento, resgate ou recuperação de criança ou adolescente vítima de morte violenta, ameaça concreta de morte ou lesão física grave;' },
                { name: '16210', sim: '74020-false-16210', nao: '74021-false-16210', texto: 'Atuação direta em ocorrência crítica envolvendo reféns, tentativa de suicídio, crise policial ou pessoa em crise de saúde mental, quando o policial militar seja diretamente exposto à morte, ameaça concreta de morte, lesão física grave ou situação de risco efetivo à própria vida ou à vida de terceiros, independentemente do desfecho final;' },
                { name: '16211', sim: '74022-false-16211', nao: '74023-false-16211', texto: 'Atuação em desastre ou calamidade em que o policial militar seja diretamente exposto a risco concreto de morte ou lesão grave, resgate de vítimas em situação crítica, múltiplas vítimas fatais ou recuperação de cadáveres, além de situações como enchentes, soterramentos, desabamentos, incêndios e eventos semelhantes.' }
            ],
            doencasPreexistentes: [
                { name: '16221', sim: '74038-false-16221', nao: '74039-false-16221', nome: 'Doenças Psicológicas/Mentais', desc: 'Transtornos de adaptação, episódios depressivos, TAB, estresse (agudo/TEPT), ansiedade, etc.' },
                { name: '16222', sim: '74040-false-16222', nao: '74041-false-16222', nome: 'Doenças Osteomusculares (Ortopédicas)', desc: 'Problemas na coluna vertebral e nos joelhos (esforço físico, carregamento de peso).' },
                { name: '16223', sim: '74042-false-16223', nao: '74043-false-16223', nome: 'Doenças Cardiovasculares e Metabólicas', desc: 'Hipertensão arterial, dislipidemias e obesidade/sobrepeso.' },
                { name: '16224', sim: '74044-false-16224', nao: '74045-false-16224', nome: 'Doenças Infecciosas e Respiratórias', desc: 'Infecções agudas das vias aéreas superiores.' },
                { name: '16225', sim: '74046-false-16225', nao: '74047-false-16225', nome: 'Outros', desc: 'Neoplasias, doenças do sistema nervoso e acidentes de trabalho.' }
            ],
            medicamentosPsiquiatricos: [
                { name: '16227', sim: '74048-false-16227', nao: '74049-false-16227', grupo: 'Antidepressivos', exemplos: 'Sertralina, Fluoxetina, Escitalopram, Citalopram, Venlafaxina, Desvenlafaxina, Duloxetina, Bupropiona, Mirtazapina, Trazodona' },
                { name: '16228', sim: '74050-false-16228', nao: '74051-false-16228', grupo: 'Ansiolíticos e Benzodiazepínicos', exemplos: 'Clonazepam (Rivotril), Alprazolam, Diazepam, Lorazepam, Buspirona' },
                { name: '16229', sim: '74052-false-16229', nao: '74053-false-16229', grupo: 'Estabilizadores de Humor', exemplos: 'Carbonato de Lítio, Ácido Valproico, Lamotrigina, Carbamazepina' },
                { name: '16230', sim: '74054-false-16230', nao: '74055-false-16230', grupo: 'Antipsicóticos', exemplos: 'Risperidona, Quetiapina, Olanzapina, Aripiprazol, Haloperidol' },
                { name: '16231', sim: '74056-false-16231', nao: '74057-false-16231', grupo: 'Estimulantes (TDAH)', exemplos: 'Metilfenidato (Ritalina/Concerta), Lisdexanfetamina (Venvanse)' },
                { name: '16232', sim: '74058-false-16232', nao: '74059-false-16232', grupo: 'Indutores do Sono (Hipnóticos)', exemplos: 'Zolpidem, Zopiclona' }
            ]
        };

        function aplicarRespostasNoDomVirtualTrauma365(doc, respostas, dadosProt364 = null) {
            const camposBase364 = dadosProt364?.campos || {};

            const setSelectPorTexto = (nameAttr, textoAlvo) => {
                if (!textoAlvo) return;
                const sel = doc.querySelector(`select[name="${nameAttr}"]`);
                if (!sel) return;
                const alvoNorm = normalizarTexto(textoAlvo);
                const opt = Array.from(sel.options).find(o => normalizarTexto(o.textContent) === alvoNorm) ||
                      Array.from(sel.options).find(o => normalizarTexto(o.textContent).includes(alvoNorm) && alvoNorm.length >= 2);
                if (opt) sel.value = opt.value;
            };

            const setRadioPorValue = (nameAttr, valExato) => {
                const radios = doc.querySelectorAll(`input[type="radio"][name="${nameAttr}"]`);
                if (!radios.length) return;
                radios.forEach(r => { r.checked = (r.value === valExato); });
                const hdn = doc.querySelector(`input[type="hidden"][name="${nameAttr}"]`);
                if (hdn) hdn.value = valExato;
            };

            const setCheckPorName = (nameAttr, marcar) => {
                const chk = doc.querySelector(`input[type="checkbox"][name="${nameAttr}"]`);
                if (chk) chk.checked = Boolean(marcar);
            };

            // 0. Identificação Funcional (16139 a 16133)
            const forcaEscolhida365 = respostas.tipoUsuario || camposBase364['tipo de usuario']?.valor || 'POLICIAL MILITAR';
            setSelectPorTexto('16139', forcaEscolhida365);

            const postoBruto365 = respostas.posto || camposBase364['posto / graduacao / cargo']?.valor || '';
            const postoPadrao365 = normalizarCargoPortalParaOpcaoGSUS_(postoBruto365, forcaEscolhida365);
            setSelectPorTexto('16138', postoPadrao365);
            const selPostocheck = doc.querySelector('select[name="16138"]');
            if (selPostocheck && !selPostocheck.value && postoBruto365) {
                setSelectPorTexto('16138', postoBruto365);
            }

            const unidAlvo = respostas.unidade || camposBase364['unidade']?.valor || '';
            const forcaRefUnid = normalizarTexto(forcaEscolhida365);
            const selUnid365 = doc.querySelector('select[name="16137"]');
            if (selUnid365 && unidAlvo) {
                const unidNorm = normalizarTexto(unidAlvo).replace(/[º°ª.\-\s]/g, '');
                let secaoAtual = '';
                const opcoesComSecao = Array.from(selUnid365.options).map(opt => {
                    const txt = (opt.textContent || '').replace(/\s+/g, ' ').trim();
                    const tNorm = normalizarTexto(txt);
                    if (tNorm.includes('a partir daqui')) {
                        if (tNorm.includes('policia civil')) secaoAtual = 'civil';
                        else if (tNorm.includes('policia penal')) secaoAtual = 'penal';
                        else if (tNorm.includes('policia militar')) secaoAtual = 'militar';
                        else if (tNorm.includes('policia cientifica')) secaoAtual = 'cientifica';
                        else if (tNorm.includes('bombeiros')) secaoAtual = 'bombeiro';
                        return null;
                    }
                    return opt.value
                        ? { opt, txt, tNorm, normCompact: tNorm.replace(/[º°ª.\-\s]/g, ''), secao: secaoAtual }
                        : null;
                }).filter(Boolean);

                let secaoEsperada = '';
                if (forcaRefUnid.includes('bombeiro')) secaoEsperada = 'bombeiro';
                else if (forcaRefUnid.includes('civil')) secaoEsperada = 'civil';
                else if (forcaRefUnid.includes('penal')) secaoEsperada = 'penal';
                else if (forcaRefUnid.includes('cientifica')) secaoEsperada = 'cientifica';
                else if (forcaRefUnid.includes('militar')) secaoEsperada = 'militar';

                const ehOpcaoGlobal = (x) =>
                    x.normCompact === 'aposentado' ||
                    x.tNorm.includes('disposicao de outro orgao') ||
                    x.normCompact === 'sesp' ||
                    x.tNorm.includes('situacoes diversas');

                const poolPreferido = secaoEsperada
                    ? opcoesComSecao.filter(x => x.secao === secaoEsperada || ehOpcaoGlobal(x))
                    : opcoesComSecao;

                const achada =
                    poolPreferido.find(x => x.normCompact === unidNorm) ||
                    opcoesComSecao.find(x => x.normCompact === unidNorm) ||
                    poolPreferido.find(x => x.normCompact.includes(unidNorm) && unidNorm.length >= 2) ||
                    opcoesComSecao.find(x => x.normCompact.includes(unidNorm) && unidNorm.length >= 2);

                if (achada) selUnid365.value = achada.opt.value;
            }

            const inpTempo = doc.querySelector('input[name="16136"]');
            if (inpTempo) {
                const tempoNum = String(respostas.tempoServico || '').replace(/\D/g, '') || camposBase364['tempo de servico (em anos)']?.valor || '';
                inpTempo.value = tempoNum;
            }

            const idadeNum = String(respostas.idade || '').replace(/\D/g, '');
            if (idadeNum) {
                setSelectPorTexto('16135', parseInt(idadeNum, 10) > 90 ? 'Mais de 90' : idadeNum);
            }

            setSelectPorTexto('16134', respostas.condicaoFuncional || camposBase364['condicao funcional']?.valor || 'Ativo');

            const mapAtividade365 = {
                'Operacional': 'Operacional / Atividade Fim',
                'Administrativo': 'Administrativo / Atividade Meio'
            };
            setSelectPorTexto('16133', mapAtividade365[respostas.atividade] || camposBase364['tipo de trabalho']?.valor || 'Operacional / Atividade Fim');

            // 1. Etapa do Atendimento (16145)
            const etapaStr = respostas.atendimento || '';
            if (etapaStr.startsWith('Etapa 1')) setRadioPorValue('16145', '73925-false-16145');
            else if (etapaStr.startsWith('Etapa 2')) setRadioPorValue('16145', '73926-false-16145');
            else setRadioPorValue('16145', '73927-false-16145');

            // 1.1 a 1.4 Quadros Sintomáticos (Sim / Não em todos os 30 itens)
            DADOS_QUESTIONARIO_TRAUMA.categoriasSintomas.forEach(cat => {
                const marcados = new Set(respostas.sintomas?.[cat.id] || []);
                cat.itens.forEach(item => {
                    setRadioPorValue(item.name, marcados.has(item.texto) ? item.sim : item.nao);
                });
            });

            // Outros Sintomas (16188)
            const temOutros = Boolean((respostas.outrosSintomas || '').trim());
            setRadioPorValue('16188', temOutros ? '73996-true-16188' : '73997-false-16188');
            const taOutros = doc.querySelector('textarea[name="textoComplementar16188"]');
            if (taOutros) taOutros.value = (respostas.outrosSintomas || '').trim();

            // 1.5 Avaliação visual/auditiva pelo profissional (16196 e 16197)
            setRadioPorValue('16196', respostas.visualInquietacao ? '73998-false-16196' : '73999-false-16196');
            setRadioPorValue('16197', respostas.visualVerborragia ? '74000-false-16197' : '74001-false-16197');

            // 2.1 Tipo de Ocorrência (16201 a 16211)
            const tiposMarcados = new Set(respostas.tiposOcorrencia || []);
            DADOS_QUESTIONARIO_TRAUMA.tiposOcorrencia.forEach(tp => {
                setRadioPorValue(tp.name, tiposMarcados.has(tp.texto) ? tp.sim : tp.nao);
            });


            // 2.2 Reincidência (16213) e 2.3 Nível de Exposição (16214)
            const mapReinc = {
                'Sim — até 3 vezes': 'até 3 vezes',
                'Sim — 3 a 6 vezes': '3 a 6 vezes',
                'Sim — 6 a 9 vezes': '6 a 9 vezes',
                'Sim — mais que 10 vezes': 'mais que 10'
            };
            if (mapReinc[respostas.reincidencia]) {
                setSelectPorTexto('16213', mapReinc[respostas.reincidencia]);
            }
            setSelectPorTexto('16214', respostas.exposicao || 'Envolvido diretamente na ocorrência');

            // 2.4 Risco (16216, 16217, 16218)
            const riscosSet = new Set(respostas.riscos || []);
            setRadioPorValue('16216', riscosSet.has('Houve risco de morte para si') ? '74032-false-16216' : '74033-false-16216');
            setRadioPorValue('16217', riscosSet.has('Risco para com os colegas') ? '74034-false-16217' : '74035-false-16217');
            setRadioPorValue('16218', riscosSet.has('Risco para terceiros (além dos envolvidos)') ? '74036-false-16218' : '74037-false-16218');

            // 3.1 Doenças Preexistentes (16221 a 16225)
            const doencasSet = new Set(respostas.doencas || []);
            DADOS_QUESTIONARIO_TRAUMA.doencasPreexistentes.forEach(d => {
                setRadioPorValue(d.name, doencasSet.has(d.nome) ? d.sim : d.nao);
            });

            // 3.2 Medicamentos Psiquiátricos (16227 a 16232)
            const medsSet = new Set(respostas.medicamentos || []);
            DADOS_QUESTIONARIO_TRAUMA.medicamentosPsiquiatricos.forEach(m => {
                setRadioPorValue(m.name, medsSet.has(m.grupo) ? m.sim : m.nao);
            });

            // 3.3 Sono (16234, 16235, 16236, 16237, 16238)
            const sonoSet = new Set(respostas.sonoPadrao || []);
            setRadioPorValue('16234', sonoSet.has('Dorme rápido') ? '74060-false-16234' : '74061-false-16234');
            setRadioPorValue('16235', sonoSet.has('Demora para dormir') ? '74062-false-16235' : '74063-false-16235');
            const mapSonoHoras = {
                'Menos de 4 horas': 'menos de 4 horas',
                '4 a 8 horas': '4 à 8 horas',
                'Mais que 8 horas': 'mais que 8 horas'
            };
            setSelectPorTexto('16236', mapSonoHoras[respostas.sonoHoras] || '4 à 8 horas');
            setRadioPorValue('16237', sonoSet.has('Desperta várias vezes à noite') ? '74067-false-16237' : '74068-false-16237');
            setRadioPorValue('16238', sonoSet.has('Acorda antes e não consegue voltar a dormir') ? '74069-false-16238' : '74070-false-16238');

            // 3.4 Alimentação (16239)
            setSelectPorTexto('16239', respostas.alimentacao || 'Não');

            // 3.5 Substâncias (16241, 16242, 16243, 16244)
            const normSub = (v) => (!v || v === 'Não usa') ? 'Não' : v;
            setSelectPorTexto('16241', normSub(respostas.subCigarro));
            setSelectPorTexto('16242', normSub(respostas.subAlcool));
            setSelectPorTexto('16243', normSub(respostas.subPsico));
            setRadioPorValue('16244', respostas.subAumento === 'Sim' ? '74083-false-16244' : '74084-false-16244');

            // 3.6 Exercícios Físicos (16246, 16247)
            const mapEx = {
                'Não': 'Não',
                '1 ou menos/sem': '1 ou menos vezes',
                '2 a 4x/sem': '2 a 4 vezes na semana',
                'Diariamente': 'Diariamente'
            };
            setSelectPorTexto('16246', mapEx[respostas.exAntes] || 'Não');
            setSelectPorTexto('16247', mapEx[respostas.exDepois] || 'Não');

            // 3.7 Rede Familiar (Checkboxes 74093..74098 e 74099..74104)
            const redeSet = new Set(respostas.redeConversa || []);
            const redeAtivaSim = respostas.redeAtiva === 'Sim';
            setCheckPorName('opcao74093', redeAtivaSim && redeSet.has('Esposa(o)/Cônjuge'));
            setCheckPorName('opcao74094', redeAtivaSim && redeSet.has('Pais'));
            setCheckPorName('opcao74095', redeAtivaSim && redeSet.has('Familiares'));
            setCheckPorName('opcao74096', redeAtivaSim && redeSet.has('Amigos'));
            setCheckPorName('opcao74097', redeAtivaSim && redeSet.has('Colegas de trabalho'));
            setCheckPorName('opcao74098', !redeAtivaSim);

            setCheckPorName('opcao74099', redeSet.has('Esposa(o)/Cônjuge'));
            setCheckPorName('opcao74100', redeSet.has('Pais'));
            setCheckPorName('opcao74101', redeSet.has('Familiares'));
            setCheckPorName('opcao74102', redeSet.has('Amigos'));
            setCheckPorName('opcao74103', redeSet.has('Colegas de trabalho'));
            setCheckPorName('opcao74104', redeSet.size === 0);

            // 3.8 Atividades de Lazer (16252 + Checkboxes 74107..74110)
            const lazerSet = new Set(respostas.lazer || []);
            const possuiLazer = respostas.possuiLazer ? (respostas.possuiLazer === 'Sim') : (lazerSet.size > 0);
            setRadioPorValue('16252', possuiLazer ? '74105-false-16252' : '74106-false-16252');
            setCheckPorName('opcao74107', lazerSet.has('Ficar em casa'));
            setCheckPorName('opcao74108', lazerSet.has('Família'));
            setCheckPorName('opcao74109', lazerSet.has('Sair sozinho'));
            setCheckPorName('opcao74110', lazerSet.has('Exercícios Físicos diversos'));

            // 4. Reagendamento Oficial (16255 e 16256)
            setRadioPorValue('16255', respostas.reagendarEtapa2 === 'Sim' ? '74111-false-16255' : '74113-false-16255');
            setRadioPorValue('16256', respostas.reagendarEtapa3 === 'Sim' ? '74114-false-16256' : '74115-false-16256');
        }

        async function abrirModalQuestionarioTrauma(ag) {
            const existente = document.getElementById('gsus-modal-trauma-overlay');
            if (existente) existente.remove();

            const prontLimpo = String(ag.prontuario || '').replace(/\D/g, '');
            const chaveRascunho = `gsus_questionario_trauma_${prontLimpo || ag.nome}`;
            const chavePontual = `gsus_flags_pontuais_prot_${prontLimpo}`;
            let salvo = {};
            try { salvo = JSON.parse(localStorage.getItem(chaveRascunho) || '{}'); } catch (e) {}

            let flagsPontuaisAntigas = null;
            try { flagsPontuaisAntigas = JSON.parse(localStorage.getItem(chavePontual) || 'null'); } catch (e) {}

            let bkpLocalProt = null;
            try {
                bkpLocalProt = prontLimpo ? JSON.parse(localStorage.getItem(`gsus_backup_campos_prot_${prontLimpo}`) || 'null') : null;
            } catch (e) {}

            if (!bkpLocalProt) {
                try {
                    const sessProt = JSON.parse(sessionStorage.getItem('gsus_copia_protocolo') || 'null');
                    if (sessProt && (!sessProt.codPaciente || sessProt.codPaciente === prontLimpo) && sessProt.campos) {
                        bkpLocalProt = sessProt;
                    }
                } catch (e) {}
            }

            const isDependenteSalvo = Boolean(bkpLocalProt?.isDependente) ||
                localStorage.getItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`) === 'dependente';
            const codProtPadraoInicial = salvo.codProtEscolhido || (isDependenteSalvo ? '363' : '364');

            const mapearEtapaSalva = (val) => {
                if (!val) return 'Etapa 1 (24 – 72h • Obrigatória)';
                if (val.startsWith('Etapa 1') || val.includes('1º')) return 'Etapa 1 (24 – 72h • Obrigatória)';
                if (val.startsWith('Etapa 2') || val.includes('2º')) return 'Etapa 2 (15º – 20º dia • Se indicada)';
                if (val.startsWith('Etapa 3') || val.includes('3º')) return 'Etapa 3 (30º – 40º dia • Obrigatória)';
                return 'Etapa 1 (24 – 72h • Obrigatória)';
            };
            const etapaInicial = mapearEtapaSalva(salvo.atendimento);

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-trauma-overlay';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: rgba(15, 23, 42, 0.65);
                z-index: 100015; display: flex; align-items: center; justify-content: center;
                padding: 12px; box-sizing: border-box;
            `;

            const modal = document.createElement('div');
            modal.style.cssText = `
                position: relative;
                background: #f8fafc; border-radius: 12px; width: 980px; max-width: 98%; height: 92vh;
                display: flex; flex-direction: column; overflow: hidden;
                box-shadow: 0 20px 50px rgba(0,0,0,0.38);
                font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b;
            `;

            modal.innerHTML = `
                <style>
                    #gsus-modal-trauma-overlay input[type="checkbox"],
                    #gsus-modal-trauma-overlay input[type="radio"] {
                        width: 15px !important;
                        height: 15px !important;
                        min-width: 15px !important;
                        min-height: 15px !important;
                        max-width: 15px !important;
                        max-height: 15px !important;
                        flex-shrink: 0 !important;
                        margin: 0 !important;
                        accent-color: #165C9F;
                        cursor: pointer;
                    }
                </style>
                <div style="background: linear-gradient(135deg, #0f3d6e 0%, #165C9F 100%); color: #fff; padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">
                    <div>
                        <div style="font-size: 16px; font-weight: 700; letter-spacing: 0.2px;">🛡️ Programa de Atenção Pós-Ocorrência Potencialmente Traumática — PMPR (Form 365)</div>
                        <div style="font-size: 12px; opacity: 0.92; margin-top: 2px;">
                            Paciente: <b class="gsus-censurar">${ag.nome}</b> • Prontuário: <b class="gsus-censurar">${ag.prontuario}</b> • Data: <b>${ag.data || formatarDataBR(new Date())}</b>
                        </div>
                    </div>
                    <button id="fechar-modal-trauma" style="border:none; background:rgba(255,255,255,0.16); color:#fff; width:32px; height:32px; border-radius:50%; font-size:16px; cursor:pointer;">✕</button>
                </div>

                <div id="barra-alerta-clinico-trauma" style="background:#eef5fc; border-bottom:1px solid #cbd5e1; padding:8px 20px; font-size:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; flex-shrink:0;">
                    <span id="resumo-contagem-sintomas" style="font-weight:600; color:#165C9F;">⏳ Carregando dados funcionais e demográficos...</span>
                    <span id="conduta-automatica-trauma" style="font-weight:700; padding:3px 10px; border-radius:12px; background:#fff; border:1px solid #93c5fd; color:#1e40af;"></span>
                </div>

                <div id="corpo-questionario-trauma" style="flex: 1; overflow-y: auto; padding: 18px 22px; display: flex; flex-direction: column; gap: 16px;">
                    <div style="text-align:center; padding:50px; color:#165C9F; font-size:14px;">⏳ Preparando formulário estruturado...</div>
                </div>

                <div style="background:#fff; border-top:1px solid #cbd5e1; padding:12px 20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; flex-shrink:0;">
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" id="btn-limpar-trauma" style="padding:8px 12px; background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; border-radius:6px; cursor:pointer; font-size:12px; font-weight:600;">🗑️ Limpar</button>
                        <button type="button" id="btn-salvar-rascunho-trauma" style="padding:8px 13px; background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc; border-radius:6px; cursor:pointer; font-size:12px; font-weight:700;">💾 Rascunho</button>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        <button type="button" id="btn-imprimir-trauma" style="padding:9px 12px; background:#334155; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:12px; font-weight:700;">🖨️ PDF</button>
                        <button type="button" id="btn-copiar-evolucao-trauma" style="padding:9px 12px; background:#0284c7; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:12px; font-weight:700;">📋 Copiar Relato</button>
                        <button type="button" id="btn-enviar-gsus-trauma-sem-assinar" style="padding:10px 15px; background:#165C9F; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:12.5px; font-weight:700; box-shadow: 0 3px 10px rgba(22,92,159,0.22);">💾 Salvar sem Assinar</button>
                        <button type="button" id="btn-enviar-gsus-trauma365" style="padding:10px 18px; background:#1b7a46; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:13px; font-weight:700; box-shadow: 0 3px 10px rgba(27,122,70,0.28);">✓ Salvar e Assinar (Evol. + 364 + 365)</button>
                    </div>
                </div>

                <div id="overlay-progresso-trauma" style="display:none; position:absolute; inset:0; background:rgba(248,250,252,0.95); z-index:50; flex-direction:column; align-items:center; justify-content:center; padding:24px; text-align:center;">
                    <div id="msg-progresso-trauma" style="color:#0f3d6e; font-size:15px; font-weight:700; margin-bottom:8px;">⏳ Processando...</div>
                    <div id="sub-progresso-trauma" style="font-size:12px; color:#64748b;">Aguarde, não feche esta janela. Seus dados preenchidos estão preservados.</div>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);
            modal.querySelector('#fechar-modal-trauma').onclick = () => overlay.remove();

            let postoAuto = salvo.posto || '';
            let tempoAuto = salvo.tempoServico || '';
            let idadeAuto = salvo.idade || '';
            let tipoUsuarioAuto = salvo.tipoUsuario || 'POLICIAL MILITAR';
            let condicaoAuto = salvo.condicaoFuncional || 'Ativo';
            let anosServCache = null;

            try {
                const [resFunc, listaPac] = await Promise.all([
                    resolverTempoServicoServidor(prontLimpo, ag.nome, false, false),
                    prontLimpo ? pesquisarPacientesNoSistemaGSUS({ prontuario: prontLimpo }) : Promise.resolve([])
                ]);
                if (resFunc) {
                    if (resFunc.anos !== undefined && resFunc.anos !== null) anosServCache = resFunc.anos;
                    if (!postoAuto && resFunc.cargo) postoAuto = resFunc.cargo;
                    if (!tempoAuto && resFunc.anos !== undefined && resFunc.anos !== null) tempoAuto = `${resFunc.anos} anos`;
                    if (!salvo.tipoUsuario && resFunc.forca) {
                        const fUp = resFunc.forca.toUpperCase();
                        if (fUp.includes('BOMBEIRO') || fUp.includes('BMPR')) tipoUsuarioAuto = 'BOMBEIRO MILITAR';
                        else if (fUp.includes('CIVIL') || fUp.includes('QPPC')) tipoUsuarioAuto = 'POLICIAL CIVIL';
                        else if (fUp.includes('CIENTIFICA') || fUp.includes('QPPO')) tipoUsuarioAuto = 'POLÍCIA CIENTÍFICA';
                        else if (fUp.includes('PENAL') || fUp.includes('QPPP')) tipoUsuarioAuto = 'POLICIAL PENAL';
                        else if (fUp.includes('QPPE')) tipoUsuarioAuto = 'QPPE';
                    }
                    if (!salvo.condicaoFuncional && resFunc.ehAposentado) condicaoAuto = 'Aposentado';
                }
                const pacExato = listaPac.find(p => String(p.prontuario) === prontLimpo) || listaPac[0];
                if (!idadeAuto && pacExato?.nasc) {
                    const anosIdade = calcularAnosCompletosDesde(pacExato.nasc);
                    if (anosIdade !== null) idadeAuto = `${anosIdade} anos`;
                }
            } catch (e) {}

            const cardStyle = `background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:16px 18px; box-shadow:0 1px 4px rgba(0,0,0,0.04);`;
            const secTitle = (num, titulo, sub = '') => `
                <div style="border-bottom:2px solid #e2e8f0; padding-bottom:8px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:baseline; flex-wrap:wrap; gap:6px;">
                    <div style="font-size:14px; font-weight:700; color:#0f3d6e;">${num}. ${titulo}</div>
                    ${sub ? `<div style="font-size:11px; color:#64748b;">${sub}</div>` : ''}
                </div>
            `;

            const etapasDiretriz = [
                {
                    valor: 'Etapa 1 (24 – 72h • Obrigatória)',
                    titulo: '1º ATENDIMENTO • ETAPA 1',
                    prazo: '24 – 72 horas do término',
                    desc: 'Acolhimento, segurança, necessidades e psicoeducação (urgências podem ser atendidas antes).'
                },
                {
                    valor: 'Etapa 2 (15º – 20º dia • Se indicada)',
                    titulo: '2º ATENDIMENTO • ETAPA 2',
                    prazo: '15º – 20º dia',
                    desc: 'Preferencialmente do 15º ao 20º dia (ajustar conforme avaliação). Persistência, agravamento, risco e proteção.'
                },
                {
                    valor: 'Etapa 3 (30º – 40º dia • Obrigatória)',
                    titulo: '3º ATENDIMENTO • ETAPA 3',
                    prazo: '30º – 40º dia',
                    desc: 'Monitoramento preventivo ao TEPT: evolução, rastreamento pertinente e decisão sobre continuidade.'
                }
            ];

            const temBackupLocal364 = Boolean(bkpLocalProt?.campos && Object.keys(bkpLocalProt.campos).length > 0);

            const corpo = modal.querySelector('#corpo-questionario-trauma');
            corpo.innerHTML = `
                <!-- 1. IDENTIFICAÇÃO E ETAPA DA DIRETRIZ -->
                <div style="${cardStyle}">
                    ${secTitle('1', 'Identificação Funcional e Etapa do Atendimento (Form 365)', 'Itens 16139 a 16145 do GSUS')}
                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap:10px; margin-bottom:12px;">
                        <div>
                            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:3px;">Corporação / Tipo Usuário:</label>
                            <select id="tr-tipo-usuario" style="width:100%; padding:7px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; background:#fff;">
                                ${['POLICIAL MILITAR', 'BOMBEIRO MILITAR', 'POLICIAL CIVIL', 'POLÍCIA CIENTÍFICA', 'POLICIAL PENAL', 'QPPE'].map(c =>
                                    `<option value="${c}" ${tipoUsuarioAuto === c ? 'selected' : ''}>${c}</option>`
                                ).join('')}
                            </select>
                        </div>
                        <div style="position:relative;">
                            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:3px;">Posto / Graduação / Cargo:</label>
                            <div style="position:relative; display:flex; align-items:center;">
                                <input type="text" id="tr-posto" autocomplete="off" value="${normalizarCargoPortalParaOpcaoGSUS_(postoAuto, tipoUsuarioAuto).replace(/"/g, '&quot;')}" placeholder="Clique ou digite..." style="width:100%; box-sizing:border-box; padding:7px 26px 7px 9px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px;">
                                <button type="button" id="btn-seta-tr-posto" tabindex="-1" style="position:absolute; right:4px; border:none; background:transparent; color:#64748b; font-size:10px; cursor:pointer; padding:4px;">▼</button>
                            </div>
                            <div id="menu-drop-tr-posto" class="gsus-menu-drop-trauma" style="display:none; position:absolute; top:100%; left:0; right:0; max-height:220px; overflow-y:auto; background:#fff; border:1px solid #93c5fd; border-radius:6px; box-shadow:0 10px 25px rgba(0,0,0,0.18); z-index:9999; margin-top:2px;"></div>
                        </div>
                        <div>
                            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:3px;">Tempo de Serviço:</label>
                            <input type="text" id="tr-tempo" value="${tempoAuto.replace(/"/g, '&quot;')}" placeholder="Ex: 8 anos" style="width:100%; box-sizing:border-box; padding:7px 9px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px;">
                        </div>
                        <div>
                            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:3px;">Idade:</label>
                            <input type="text" id="tr-idade" value="${idadeAuto.replace(/"/g, '&quot;')}" placeholder="Ex: 34 anos" style="width:100%; box-sizing:border-box; padding:7px 9px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px;">
                        </div>
                        <div style="position:relative;">
                            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:3px;">Unidade de Trabalho:</label>
                            <div style="position:relative; display:flex; align-items:center;">
                                <input type="text" id="tr-unidade" autocomplete="off" value="${(salvo.unidade || bkpLocalProt?.campos?.['unidade']?.valor || '').replace(/"/g, '&quot;')}" placeholder="Clique ou digite p/ filtrar..." style="width:100%; box-sizing:border-box; padding:7px 26px 7px 9px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px;">
                                <button type="button" id="btn-seta-tr-unidade" tabindex="-1" style="position:absolute; right:4px; border:none; background:transparent; color:#64748b; font-size:10px; cursor:pointer; padding:4px;">▼</button>
                            </div>
                            <div id="menu-drop-tr-unidade" class="gsus-menu-drop-trauma" style="display:none; position:absolute; top:100%; left:0; min-width:290px; right:0; max-height:240px; overflow-y:auto; background:#fff; border:1px solid #93c5fd; border-radius:6px; box-shadow:0 10px 25px rgba(0,0,0,0.18); z-index:9999; margin-top:2px;"></div>
                        </div>
                    </div>

                    <div style="display:flex; flex-wrap:wrap; gap:16px; align-items:center; background:#f8fafc; padding:10px 12px; border-radius:8px; border:1px solid #e2e8f0; margin-bottom:10px;">
                        <div style="display:flex; align-items:center; gap:8px; font-size:12px;">
                            <b style="color:#334155;">Atividade:</b>
                            ${['Operacional', 'Administrativo'].map(op => `
                                <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; padding:4px 10px; border-radius:14px; background:#fff; border:1px solid #cbd5e1;">
                                    <input type="radio" name="tr-atividade" value="${op}" ${(salvo.atividade || 'Operacional') === op ? 'checked' : ''}> <span>${op}</span>
                                </label>
                            `).join('')}
                        </div>
                        <div style="display:flex; align-items:center; gap:8px; font-size:12px;">
                            <b style="color:#334155;">Condição Funcional:</b>
                            ${['Ativo', 'Aposentado'].map(cf => `
                                <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; padding:4px 10px; border-radius:14px; background:#fff; border:1px solid #cbd5e1;">
                                    <input type="radio" name="tr-condicao" value="${cf}" ${condicaoAuto === cf ? 'checked' : ''}> <span>${cf}</span>
                                </label>
                            `).join('')}
                        </div>
                    </div>

                    <!-- Seleção das 3 Etapas da Diretriz (Campo 16145 do Form 365) -->
                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:10px; margin-bottom:10px;">
                        ${etapasDiretriz.map(et => `
                            <label style="display:flex; align-items:flex-start; gap:8px; padding:10px 12px; border-radius:8px; border:1.5px solid #93c5fd; border-left:4px solid #165C9F; background:#fff; cursor:pointer;">
                                <input type="radio" name="tr-atendimento" value="${et.valor}" ${etapaInicial === et.valor ? 'checked' : ''} style="margin-top:3px !important;">
                                <div style="line-height:1.38;">
                                    <div style="font-size:13px; font-weight:700; color:#165C9F;">${et.prazo}</div>
                                    <div style="font-size:11px; font-weight:700; color:#0f172a; margin:2px 0;">${et.titulo}</div>
                                    <div style="font-size:11px; color:#475569;">${et.desc}</div>
                                </div>
                            </label>
                        `).join('')}
                    </div>

                    <div style="background:#0f3d6e; color:#fff; padding:8px 14px; border-radius:6px; font-size:11.5px; font-weight:600; margin-bottom:10px;">
                        🛡️ Afastamento operacional e administrativo por 5 dias desde o término; retorno após prazo + Etapa 1, respeitadas restrições.
                    </div>

                    <div id="box-apresentacao-trauma" style="background:#eff6ff; border:1px solid #93c5fd; border-left:4px solid #165C9F; border-radius:6px; overflow:hidden; font-size:12.5px; line-height:1.55; color:#1e293b;">
                        <div style="padding:12px 15px;">
                            <div style="text-align:center; font-weight:700; color:#0f3d6e; margin-bottom:6px;">
                                APRESENTAÇÃO: Bom dia/Boa tarde.
                            </div>
                            <div style="text-align:justify;">
                                Meu nome é <b>${capitalizarPrimeiroNome(detectarUsuarioLogadoTopo())}</b>. O senhor foi chamado para atendimento hoje por ter passado por uma ocorrência de alto risco. Nesse tipo de situação, seu organismo entra em modo de <b>sobrevivência imediata</b>. Priorizando o instinto sobre o raciocínio lógico, entrando em ação a <b><i>Adrenalina e o Cortisol</i>. Esses <mark style="background:#fde047; color:#111; padding:0 3px; border-radius:2px;">hormônios</mark> ajudam, por exemplo quando precisamos de explosão física, reação rápida, sustentação de esforço, aguça percepções como de atenção e visão etc. Isso é uma reação esperada e natural do corpo, uma adaptação às circunstâncias de risco. Porém,</b> <i>se o nível de cortisol não baixar ao longo dos dias, o militar permanece em hipervigilância, tratando o ambiente doméstico como se fosse a zona de conflito. É esse excesso químico que impede o cérebro de relaxar, gerando a base biológica para o Estresse Agudo ou Transtorno de estresse pós-traumático. Se, por exemplo, o militar mantiver alterações do seu metabolismo ou percepções por mais de um mês, a gente pode estar numa condição de estresse pós-traumático. Sendo assim, nosso objetivo com esta entrevista é monitorar sua condição de saúde emocional e até fisiológica.</i>
                            </div>
                        </div>
                        <div style="background:#fef2f2; border-top:1px solid #fecaca; padding:6px 15px; color:#dc2626; font-size:11.5px; font-weight:600;">
                            Esta apresentação deve ser restrita apenas para a Etapa 1 (primeiro atendimento).
                        </div>
                    </div>
                </div>

                <!-- 2. QUADROS SINTOMÁTICOS -->
                <div style="${cardStyle}">
                    ${secTitle('2', 'Quadros Sintomáticos', 'Marque os sintomas relatados ou observados (os não marcados vão como "Não" no Form 365)')}
                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(410px, 1fr)); gap:12px;">
                        ${DADOS_QUESTIONARIO_TRAUMA.categoriasSintomas.map(cat => `
                            <div style="border:1px solid #cbd5e1; border-top:3px solid ${cat.cor}; border-radius:8px; padding:10px 12px; background:#fcfcfd;">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                                    <span style="font-weight:700; font-size:12.5px; color:${cat.cor};">${cat.titulo}</span>
                                    <span id="badge-cat-${cat.id}" style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:10px; background:#f1f5f9; color:#334155;">0 marcado(s)</span>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:6px;">
                                    ${cat.itens.map((item) => {
                                        const checked = Array.isArray(salvo.sintomas?.[cat.id]) && salvo.sintomas[cat.id].includes(item.texto);
                                        return `
                                            <label style="display:flex; align-items:flex-start; gap:8px; font-size:11.5px; cursor:pointer; line-height:1.38; padding:2px 4px; border-radius:4px;">
                                                <input type="checkbox" class="chk-sintoma-trauma" data-cat="${cat.id}" value="${item.texto.replace(/"/g, '&quot;')}" ${checked ? 'checked' : ''} style="margin-top:2px !important;">
                                                <span>${item.texto}</span>
                                            </label>
                                        `;
                                    }).join('')}
                                    ${cat.id === 'dissociacao' ? `
                                        <div style="margin-top:4px; display:flex; align-items:center; gap:6px;">
                                            <span style="font-size:11.5px; font-weight:600; white-space:nowrap;">Outros Sintomas (16188):</span>
                                            <input type="text" id="tr-outros-sintomas" value="${(salvo.outrosSintomas || '').replace(/"/g, '&quot;')}" placeholder="Descreva se houver..." style="flex:1; padding:4px 8px; border:1px solid #cbd5e1; border-radius:5px; font-size:11.5px;">
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        `).join('')}
                    </div>

                    <!-- 2.1 Avaliação visual/auditiva (Campos 16196 e 16197 do Form 365) -->
                    <div style="margin-top:14px; background:#fffbeb; border:1px solid #fcd34d; border-left:4px solid #d97706; border-radius:8px; padding:10px 14px;">
                        <div style="font-size:12px; font-weight:700; color:#92400e; margin-bottom:2px;">2.1 Avaliação Visual / Auditiva do Paciente (Campos 16196 e 16197):</div>
                        <div style="font-size:11px; color:#b45309; margin-bottom:8px;">⚠️ ITEM APENAS PARA VISUALIZAÇÃO E IDENTIFICAÇÃO POR PARTE DO PROFISSIONAL (NÃO PRECISA LER PARA O PACIENTE)</div>
                        <div style="display:flex; flex-wrap:wrap; gap:18px; font-size:12px; align-items:center;">
                            <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; background:#fff; padding:5px 10px; border-radius:6px; border:1px solid #fde68a;">
                                <input type="checkbox" id="tr-visual-inquieta" ${salvo.visualInquietacao ? 'checked' : ''}>
                                <span><b>Inquietação motora</b> (ficar mexendo a perna ou as mãos)</span>
                            </label>
                            <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; background:#fff; padding:5px 10px; border-radius:6px; border:1px solid #fde68a;">
                                <input type="checkbox" id="tr-visual-verborragia" ${salvo.visualVerborragia ? 'checked' : ''}>
                                <span><b>Verborragia</b> (fala compulsiva / uso excessivo de palavras)</span>
                            </label>
                        </div>
                    </div>
                </div>

                <!-- 3. DADOS DA OCORRÊNCIA -->
                <div style="${cardStyle}">
                    ${secTitle('3', 'Dados da Ocorrência', 'O relato abaixo preenche a História Mórbida Atual (HMA) na evolução do GSUS')}
                    <div style="margin-bottom:14px;">
                        <label style="display:block; font-size:12px; font-weight:700; color:#334155; margin-bottom:4px;">3.1 Relato da Ocorrência (História Mórbida Atual):</label>
                        <textarea id="tr-relato-ocorrencia" rows="3" placeholder="Descreva o relato do paciente sobre a ocorrência..." style="width:100%; box-sizing:border-box; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; font-family:inherit;">${salvo.relatoOcorrencia || ''}</textarea>
                    </div>

                    <div style="margin-bottom:14px;">
                        <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">3.2 Tipo de Ocorrência (marque o(s) enquadramento(s)):</div>
                        <div style="border:1px solid #cbd5e1; border-radius:6px; padding:8px 10px; background:#f8fafc; display:flex; flex-direction:column; gap:6px;">
                            ${DADOS_QUESTIONARIO_TRAUMA.tiposOcorrencia.map((tp) => {
                                const chk = Array.isArray(salvo.tiposOcorrencia) && salvo.tiposOcorrencia.includes(tp.texto);
                                return `
                                    <label style="display:flex; align-items:flex-start; gap:9px; font-size:11.5px; line-height:1.4; cursor:pointer; background:#fff; padding:7px 10px; border-radius:5px; border:1px solid #e2e8f0;">
                                        <input type="checkbox" class="chk-tipo-ocorrencia" value="${tp.texto.replace(/"/g, '&quot;')}" ${chk ? 'checked' : ''} style="margin-top:2px !important;">
                                        <span>${tp.texto}</span>
                                    </label>
                                `;
                            }).join('')}
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:12px;">
                        <div style="background:#f8fafc; padding:10px 12px; border-radius:6px; border:1px solid #e2e8f0;">
                            <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">3.3 Reincidência no mesmo tipo de ocorrência?</div>
                            <div style="display:flex; flex-direction:column; gap:5px; font-size:11.5px;">
                                ${['Não', 'Sim — até 3 vezes', 'Sim — 3 a 6 vezes', 'Sim — 6 a 9 vezes', 'Sim — mais que 10 vezes'].map(op => `
                                    <label style="display:flex; align-items:center; gap:7px; cursor:pointer;">
                                        <input type="radio" name="tr-reincidencia" value="${op}" ${(salvo.reincidencia || 'Não') === op ? 'checked' : ''}> <span>${op}</span>
                                    </label>
                                `).join('')}
                            </div>
                        </div>

                        <div style="background:#f8fafc; padding:10px 12px; border-radius:6px; border:1px solid #e2e8f0;">
                            <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">3.4 Nível de Exposição:</div>
                            <div style="display:flex; flex-direction:column; gap:5px; font-size:11.5px;">
                                ${[
                                    'Envolvido diretamente na ocorrência',
                                    'Estava próximo',
                                    'Chegou em apoio posterior ao acontecido',
                                    'Não estava no local mas tem algum vínculo direto/indireto com os participantes'
                                ].map(op => `
                                    <label style="display:flex; align-items:flex-start; gap:7px; cursor:pointer; line-height:1.35;">
                                        <input type="radio" name="tr-exposicao" value="${op}" ${(salvo.exposicao || 'Envolvido diretamente na ocorrência') === op ? 'checked' : ''} style="margin-top:2px !important;"> <span>${op}</span>
                                    </label>
                                `).join('')}
                            </div>
                        </div>

                        <div style="background:#f8fafc; padding:10px 12px; border-radius:6px; border:1px solid #e2e8f0;">
                            <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">3.5 Percepção de Risco (Você sente que gerou):</div>
                            <div style="display:flex; flex-direction:column; gap:6px; font-size:11.5px;">
                                ${[
                                    'Houve risco de morte para si',
                                    'Risco para com os colegas',
                                    'Risco para terceiros (além dos envolvidos)'
                                ].map(op => {
                                    const chk = Array.isArray(salvo.riscos) && salvo.riscos.includes(op);
                                    return `
                                        <label style="display:flex; align-items:center; gap:7px; cursor:pointer;">
                                            <input type="checkbox" class="chk-risco-trauma" value="${op}" ${chk ? 'checked' : ''}> <span>${op}</span>
                                        </label>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 4. PSICOEDUCAÇÃO E HÁBITOS DE VIDA -->
                <div style="${cardStyle}">
                    ${secTitle('4', 'Psicoeducação e Hábitos de Vida')}

                    <div style="margin-bottom:12px;">
                        <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">4.1 Quadro Clínico (Doenças Preexistentes):</div>
                        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:6px;">
                            ${DADOS_QUESTIONARIO_TRAUMA.doencasPreexistentes.map(d => {
                                const chk = Array.isArray(salvo.doencas) && salvo.doencas.includes(d.nome);
                                return `
                                    <label style="display:flex; align-items:flex-start; gap:7px; font-size:11.5px; background:#f8fafc; padding:6px 8px; border-radius:5px; border:1px solid #e2e8f0; cursor:pointer; line-height:1.35;">
                                        <input type="checkbox" class="chk-doenca-trauma" value="${d.nome}" ${chk ? 'checked' : ''} style="margin-top:2px !important;">
                                        <span><b>${d.nome}:</b> <span style="color:#64748b;">${d.desc}</span></span>
                                    </label>
                                `;
                            }).join('')}
                        </div>
                    </div>

                    <div style="margin-bottom:12px; background:#f8fafc; padding:10px 12px; border-radius:6px; border:1px solid #e2e8f0;">
                        <div style="display:flex; align-items:center; gap:14px; font-size:12px; margin-bottom:6px;">
                            <b>4.2 Faz uso de algum medicamento psiquiátrico?</b>
                            <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="radio" name="tr-med-uso" value="Não" ${(salvo.usaMedicamento || 'Não') === 'Não' ? 'checked' : ''}> <span>Não</span></label>
                            <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="radio" name="tr-med-uso" value="Sim" ${salvo.usaMedicamento === 'Sim' ? 'checked' : ''}> <span>Sim</span></label>
                        </div>
                        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:5px;">
                            ${DADOS_QUESTIONARIO_TRAUMA.medicamentosPsiquiatricos.map(m => {
                                const chk = Array.isArray(salvo.medicamentos) && salvo.medicamentos.includes(m.grupo);
                                return `
                                    <label style="display:flex; align-items:flex-start; gap:7px; font-size:11px; background:#fff; padding:5px 7px; border-radius:4px; border:1px solid #e2e8f0; cursor:pointer; line-height:1.35;">
                                        <input type="checkbox" class="chk-med-trauma" value="${m.grupo}" ${chk ? 'checked' : ''} style="margin-top:2px !important;">
                                        <span><b>${m.grupo}:</b> <span style="color:#64748b;">${m.exemplos}</span></span>
                                    </label>
                                `;
                            }).join('')}
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:12px; margin-bottom:12px;">
                        <div style="background:#f8fafc; padding:10px 12px; border-radius:6px; border:1px solid #e2e8f0;">
                            <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">4.3 Como é o seu sono?</div>
                            <div style="display:flex; flex-direction:column; gap:5px; font-size:11.5px;">
                                ${['Dorme rápido', 'Demora para dormir', 'Desperta várias vezes à noite', 'Acorda antes e não consegue voltar a dormir'].map(op => {
                                    const chk = Array.isArray(salvo.sonoPadrao) && salvo.sonoPadrao.includes(op);
                                    return `<label style="display:flex; align-items:center; gap:7px; cursor:pointer;"><input type="checkbox" class="chk-sono-trauma" value="${op}" ${chk ? 'checked' : ''}> <span>${op}</span></label>`;
                                }).join('')}
                                <div style="margin-top:4px; padding-top:6px; border-top:1px dashed #cbd5e1;">
                                    <div style="font-weight:700; margin-bottom:4px;">Horas contínuas de sono:</div>
                                    <div style="display:flex; flex-wrap:wrap; gap:10px;">
                                        ${['Menos de 4 horas', '4 a 8 horas', 'Mais que 8 horas'].map(h => `
                                            <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="radio" name="tr-sono-horas" value="${h}" ${(salvo.sonoHoras || '4 a 8 horas') === h ? 'checked' : ''}> <span>${h}</span></label>
                                        `).join('')}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div style="background:#f8fafc; padding:10px 12px; border-radius:6px; border:1px solid #e2e8f0;">
                            <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">4.4 Alimentação e 4.5 Substâncias:</div>
                            <div style="font-size:11.5px; margin-bottom:8px;">
                                <div style="font-weight:700; margin-bottom:4px;">Alteração no padrão alimentar:</div>
                                <div style="display:flex; flex-wrap:wrap; gap:12px;">
                                    ${['Não', 'Aumento', 'Redução'].map(al => `
                                        <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="radio" name="tr-alimentacao" value="${al}" ${(salvo.alimentacao || 'Não') === al ? 'checked' : ''}> <span>${al}</span></label>
                                    `).join('')}
                                </div>
                            </div>
                            <div style="font-size:11.5px; display:flex; flex-direction:column; gap:5px;">
                                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;"><b>Cigarro/Vaper:</b>
                                    ${['Não usa', 'Eventualmente', 'Diariamente'].map(v => `<label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="radio" name="tr-sub-cigarro" value="${v}" ${(salvo.subCigarro || 'Não usa') === v ? 'checked' : ''}> <span>${v}</span></label>`).join('')}
                                </div>
                                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;"><b>Álcool:</b>
                                    ${['Não usa', 'Eventualmente', 'Diariamente'].map(v => `<label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="radio" name="tr-sub-alcool" value="${v}" ${(salvo.subAlcool || 'Não usa') === v ? 'checked' : ''}> <span>${v}</span></label>`).join('')}
                                </div>
                                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;"><b>Subst. psicoativas:</b>
                                    ${['Não usa', 'Eventualmente', 'Diariamente'].map(v => `<label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="radio" name="tr-sub-psico" value="${v}" ${(salvo.subPsico || 'Não usa') === v ? 'checked' : ''}> <span>${v}</span></label>`).join('')}
                                </div>
                                <div style="margin-top:3px; padding-top:5px; border-top:1px dashed #cbd5e1; display:flex; flex-wrap:wrap; align-items:center; gap:10px;">
                                    <b>Aumento do consumo após ocorrência?</b>
                                    <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="radio" name="tr-sub-aumento" value="Não" ${(salvo.subAumento || 'Não') === 'Não' ? 'checked' : ''}> <span>Não</span></label>
                                    <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="radio" name="tr-sub-aumento" value="Sim" ${salvo.subAumento === 'Sim' ? 'checked' : ''}> <span>Sim</span></label>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:12px;">
                        <div style="background:#f8fafc; padding:10px 12px; border-radius:6px; border:1px solid #e2e8f0; font-size:11.5px;">
                            <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">4.6 Exercícios Físicos:</div>
                            <div style="margin-bottom:8px;">
                                <div style="font-weight:700; margin-bottom:4px;">Antes da ocorrência:</div>
                                <div style="display:flex; flex-direction:column; gap:4px;">
                                    ${['Não', '1 ou menos/sem', '2 a 4x/sem', 'Diariamente'].map(f => `<label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="radio" name="tr-ex-antes" value="${f}" ${(salvo.exAntes || 'Não') === f ? 'checked' : ''}> <span>${f}</span></label>`).join('')}
                                </div>
                            </div>
                            <div>
                                <div style="font-weight:700; margin-bottom:4px;">Após a ocorrência:</div>
                                <div style="display:flex; flex-direction:column; gap:4px;">
                                    ${['Não', '1 ou menos/sem', '2 a 4x/sem', 'Diariamente'].map(f => `<label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="radio" name="tr-ex-depois" value="${f}" ${(salvo.exDepois || 'Não') === f ? 'checked' : ''}> <span>${f}</span></label>`).join('')}
                                </div>
                            </div>
                            <div style="font-size:10.5px; color:#64748b; margin-top:6px;">*Observar se houve aumento excessivo como tática de fuga/escape.</div>
                        </div>

                        <div style="background:#f8fafc; padding:10px 12px; border-radius:6px; border:1px solid #e2e8f0; font-size:11.5px;">
                            <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">4.7 Rede Familiar e 4.8 Lazer:</div>
                            <div style="margin-bottom:8px; display:flex; align-items:center; gap:10px;">
                                <b>Rede de apoio ativa:</b>
                                <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="radio" name="tr-rede-ativa" value="Sim" ${(salvo.redeAtiva || 'Sim') === 'Sim' ? 'checked' : ''}> <span>Sim</span></label>
                                <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="radio" name="tr-rede-ativa" value="Não" ${salvo.redeAtiva === 'Não' ? 'checked' : ''}> <span>Não</span></label>
                            </div>
                            <div style="margin-bottom:8px;">
                                <div style="font-weight:700; margin-bottom:4px;">Com quem conversa sobre assuntos difíceis:</div>
                                <div style="display:flex; flex-wrap:wrap; gap:8px 12px;">
                                    ${['Esposa(o)/Cônjuge', 'Pais', 'Familiares', 'Amigos', 'Colegas de trabalho'].map(p => {
                                        const chk = Array.isArray(salvo.redeConversa) && salvo.redeConversa.includes(p);
                                        return `<label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" class="chk-rede-trauma" value="${p}" ${chk ? 'checked' : ''}> <span>${p}</span></label>`;
                                    }).join('')}
                                </div>
                            </div>
                            <div style="padding-top:6px; border-top:1px dashed #cbd5e1;">
                                <div style="margin-bottom:5px; display:flex; align-items:center; gap:10px;">
                                    <b>4.8 Momentos de descompressão fora do trabalho (16252):</b>
                                    <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="radio" name="tr-possui-lazer" value="Sim" ${(salvo.possuiLazer || 'Sim') === 'Sim' ? 'checked' : ''}> <span>Sim</span></label>
                                    <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="radio" name="tr-possui-lazer" value="Não" ${salvo.possuiLazer === 'Não' ? 'checked' : ''}> <span>Não</span></label>
                                </div>
                                <div style="display:flex; flex-wrap:wrap; gap:8px 12px;">
                                    ${['Ficar em casa', 'Família', 'Sair sozinho', 'Exercícios Físicos diversos'].map(lz => {
                                        const chk = Array.isArray(salvo.lazer) && salvo.lazer.includes(lz);
                                        return `<label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" class="chk-lazer-trauma" value="${lz}" ${chk ? 'checked' : ''}> <span>${lz}</span></label>`;
                                    }).join('')}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div style="margin-top:12px; background:#f0fdf4; border-left:4px solid #15803d; padding:10px 14px; border-radius:6px; font-size:11.5px; line-height:1.5; color:#14532d;">
                        <b>🗣️ Finalização / Agradecimentos:</b> “Bom, finalizamos a aplicação do questionário voltado para o evento que o senhor vivenciou. Porém, o programa PRUMOS não é restrito a esse tipo de atendimento. Diante disso, deixo este espaço para o senhor(a) trazer alguma questão que lhe cause sofrimento psíquico, caso sinta essa necessidade ou vontade. Ademais, esclarecemos que o programa realiza atendimentos não só para o policial, como também para seus dependentes.”
                    </div>
                </div>

                <!-- 5. RELATÓRIO OBRIGATÓRIO (FICHA 364 / 363 - IGUAL À EVOLUÇÃO RÁPIDA) -->
                <div id="sec-relatorio-obrigatorio-trauma" style="${cardStyle} border: 1.5px solid #c4b5fd;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:2px solid #ede9fe; padding-bottom:8px; margin-bottom:10px;">
                        <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;">
                            <span style="font-size:14px; font-weight:700; color:#0f3d6e;">📋 5. Relatório Obrigatório (Ficha 364 / 363)</span>
                            <span id="badge-tr-status-prot" style="font-size:11px; font-weight:600; padding:2px 8px; border-radius:10px; background:${temBackupLocal364 ? '#dcfce7' : '#fef3c7'}; color:${temBackupLocal364 ? '#15803d' : '#92400e'};">
                                ${temBackupLocal364 ? '✅ Histórico anterior localizado' : 'ℹ️ Clique em Conferir / Responder se for 1º atendimento'}
                            </span>
                        </div>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <button type="button" id="btn-tr-conferir-prot" style="padding:5px 11px; background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc; border-radius:5px; cursor:pointer; font-size:11.5px; font-weight:700;">
                                🔍 Conferir / Responder
                            </button>
                            <select id="tr-tipo-prot" style="padding:5px 8px; border:1px solid #cbd5e1; border-radius:5px; font-size:11.5px; font-weight:600; background:#fff;">
                                <option value="364" ${codProtPadraoInicial === '364' ? 'selected' : ''}>Ficha Servidor (364)</option>
                                <option value="363" ${codProtPadraoInicial === '363' ? 'selected' : ''}>Ficha Dependente (363)</option>
                            </select>
                        </div>
                    </div>

                    <div id="aviso-tr-reversao-prot" style="display:none; background:#fef9e7; border:1px solid #f1c40f; border-left:4px solid #d4ac0d; color:#7d6608; padding:8px 11px; border-radius:6px; font-size:11.5px; margin-bottom:10px; line-height:1.45;"></div>

                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                        <label id="lbl-tr-prot-nao" style="display:flex; align-items:flex-start; gap:8px; padding:9px 11px; border:1.5px solid #1b7a46; border-radius:6px; background:#f0fdf4; cursor:pointer; font-size:12px;">
                            <input type="radio" name="tr-mudou-prot" value="nao" checked style="margin-top:2px !important;">
                            <div>
                                <div style="font-weight:700; color:#15803d;">Nada mudou (Salvar oculto)</div>
                                <div style="font-size:11px; color:#475569;">Copia o relatório anterior, sincroniza idade/tempo/dados funcionais e salva junto com o Pós-Trauma.</div>
                            </div>
                        </label>
                        <label id="lbl-tr-prot-sim" style="display:flex; align-items:flex-start; gap:8px; padding:9px 11px; border:1.5px solid #cbd5e1; border-radius:6px; background:#fff; cursor:pointer; font-size:12px;">
                            <input type="radio" name="tr-mudou-prot" value="sim" style="margin-top:2px !important;">
                            <div>
                                <div style="font-weight:700; color:#7d3c98;">Algo mudou / 1º Atendimento (Editar aqui)</div>
                                <div style="font-size:11px; color:#475569;">Puxa todos os campos do Relatório Obrigatório nesta tela para responder ou alterar antes de salvar.</div>
                            </div>
                        </label>
                    </div>

                    <div id="box-tr-editar-prot" style="display:none; margin-top:10px; padding:10px 12px; background:#faf5ff; border:1px solid #d8b4fe; border-radius:6px; font-size:12px;"></div>
                </div>

                <!-- 6. REAGENDAMENTO OFICIAL (CAMPOS 16255 E 16256 DO FORM 365) + AGENDA INTELIGENTE -->
                <div style="${cardStyle} border: 2px solid #93c5fd; background: #f8fbff;">
                    ${secTitle('6', 'Reagendamento Oficial (Form 365: 16255 e 16256) e Busca de Horários', 'Preenchido automaticamente conforme o escore de sintomas')}
                    <div id="painel-orientacao-retorno" style="padding:10px 12px; border-radius:6px; font-size:12px; margin-bottom:12px; line-height:1.45;"></div>

                    <!-- Perguntas 4.1 e 4.2 do formulário oficial 365 -->
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:12px; background:#fff; padding:10px 12px; border-radius:8px; border:1px solid #cbd5e1;">
                        <div style="font-size:12px;">
                            <div style="font-weight:700; color:#0f3d6e; margin-bottom:5px;">4.1 Necessário retorno p/ 2º atendimento (15 a 20 dias)? (16255)</div>
                            <div style="display:flex; gap:14px;">
                                <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="radio" name="tr-reag-etapa2" value="Sim" ${salvo.reagendarEtapa2 === 'Sim' ? 'checked' : ''}> <span>Sim</span></label>
                                <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="radio" name="tr-reag-etapa2" value="Não" ${(salvo.reagendarEtapa2 || 'Não') === 'Não' ? 'checked' : ''}> <span>Não</span></label>
                            </div>
                        </div>
                        <div style="font-size:12px;">
                            <div style="font-weight:700; color:#0f3d6e; margin-bottom:5px;">4.2 Acertado retorno p/ 3º atendimento (30 a 40 dias)? (16256)</div>
                            <div style="display:flex; gap:14px;">
                                <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="radio" name="tr-reag-etapa3" value="Sim" ${(salvo.reagendarEtapa3 || 'Sim') === 'Sim' ? 'checked' : ''}> <span>Sim</span></label>
                                <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input type="radio" name="tr-reag-etapa3" value="Não" ${salvo.reagendarEtapa3 === 'Não' ? 'checked' : ''}> <span>Não</span></label>
                            </div>
                        </div>
                    </div>

                    <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:flex-end; margin-bottom:12px;">
                        <div>
                            <label style="display:block; font-size:11px; font-weight:700; color:#334155; margin-bottom:3px;">Janela / Prazo de Retorno:</label>
                            <select id="tr-prazo-dias" style="padding:7px 10px; border:1px solid #93c5fd; border-radius:6px; font-size:12px; font-weight:700; background:#fff; color:#0f3d6e;">
                                <option value="15">15º – 20º dia (Etapa 2 • Se indicada — ~15 dias)</option>
                                <option value="30">30º – 40º dia (Etapa 3 • Obrigatória — ~30 dias)</option>
                            </select>
                        </div>
                        <div>
                            <label style="display:block; font-size:11px; font-weight:700; color:#334155; margin-bottom:3px;">Data Alvo Referência:</label>
                            <input type="text" id="tr-data-alvo-retorno" readonly style="width:125px; padding:7px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; font-weight:700; background:#eef2f6; color:#1e293b; text-align:center;">
                        </div>
                        <label style="display:inline-flex; align-items:center; gap:6px; font-size:11.5px; color:#334155; cursor:pointer; padding-bottom:7px;">
                            <input type="checkbox" id="tr-incluir-bloq-retorno" checked>
                            <span>Incluir horários bloqueados (desbloqueia ao agendar)</span>
                        </label>
                        <button type="button" id="btn-buscar-horarios-retorno" style="padding:8px 16px; background:#165C9F; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:700; font-size:12px;">
                            🔍 Buscar Horários Disponíveis
                        </button>
                    </div>

                    <div id="lista-sugestoes-retorno" style="font-size:12px;"></div>
                </div>
            `;

            const selTipoUsuarioTr = modal.querySelector('#tr-tipo-usuario');
            const inpPostoTr = modal.querySelector('#tr-posto');
            const inpUnidadeTr = modal.querySelector('#tr-unidade');

            instalarDropdownPesquisavelTrauma_(
                inpPostoTr,
                modal.querySelector('#btn-seta-tr-posto'),
                modal.querySelector('#menu-drop-tr-posto'),
                () => POSTOS_GSUS_POR_FORCA[selTipoUsuarioTr?.value || 'POLICIAL MILITAR'] || POSTOS_GSUS_POR_FORCA['POLICIAL MILITAR']
            );

            instalarDropdownPesquisavelTrauma_(
                inpUnidadeTr,
                modal.querySelector('#btn-seta-tr-unidade'),
                modal.querySelector('#menu-drop-tr-unidade'),
                () => obterUnidadesPorForcaTrauma_(selTipoUsuarioTr?.value || 'POLICIAL MILITAR')
            );

            selTipoUsuarioTr?.addEventListener('change', () => {
                const forcaSel = selTipoUsuarioTr.value || 'POLICIAL MILITAR';
                const postosForca = POSTOS_GSUS_POR_FORCA[forcaSel] || [];
                const unidadesForca = obterUnidadesPorForcaTrauma_(forcaSel);

                if (inpPostoTr) {
                    const pNorm = normalizarTexto(inpPostoTr.value).replace(/-/g, ' ');
                    const pValido = postosForca.some(p => normalizarTexto(p).replace(/-/g, ' ') === pNorm);
                    if (!pValido) inpPostoTr.value = forcaSel === 'POLICIAL PENAL' ? 'Policial Penal' : '';
                }
                if (inpUnidadeTr && inpUnidadeTr.value.trim()) {
                    const uNorm = normalizarTexto(inpUnidadeTr.value).replace(/[º°ª.\-\s]/g, '');
                    const uValida = unidadesForca.some(u => normalizarTexto(u).replace(/[º°ª.\-\s]/g, '') === uNorm);
                    if (!uValida) inpUnidadeTr.value = '';
                }
            });

            let diasRecomendadosAuto = 30;
            let prazoEditadoManualmente = false;
            let reagEditadoManualmente = false;
            let precisaDesarmamentoEtapa3 = false;

            // =================================================================
            // INTEGRAÇÃO DO RELATÓRIO OBRIGATÓRIO (364 / 363) INLINE NO TRAUMA
            // =================================================================
            let ctxAtendimentoCache = null;
            let promessaCtxAtendimento = null;
            let edicaoCustomizadaProtDoc = null;

            const boxEditarProt = corpo.querySelector('#box-tr-editar-prot');
            const lblProtNao = corpo.querySelector('#lbl-tr-prot-nao');
            const lblProtSim = corpo.querySelector('#lbl-tr-prot-sim');
            const radioProtNao = corpo.querySelector('input[name="tr-mudou-prot"][value="nao"]');
            const radioProtSim = corpo.querySelector('input[name="tr-mudou-prot"][value="sim"]');
            const selTipoProt = corpo.querySelector('#tr-tipo-prot');
            const badgeStatusProt = corpo.querySelector('#badge-tr-status-prot');
            const avisoReversaoProtEl = corpo.querySelector('#aviso-tr-reversao-prot');

            const obterContextoUnicoTrauma = async () => {
                if (ctxAtendimentoCache) return ctxAtendimentoCache;
                if (!promessaCtxAtendimento) {
                    promessaCtxAtendimento = obterContextoAtendimentoParaEvolucao(ag)
                        .then((c) => {
                            ctxAtendimentoCache = c;
                            if (c?.dadosUltimoProt?.campos && Object.keys(c.dadosUltimoProt.campos).length > 0) {
                                bkpLocalProt = c.dadosUltimoProt;
                                if (badgeStatusProt && document.body.contains(badgeStatusProt)) {
                                    badgeStatusProt.style.background = '#dcfce7';
                                    badgeStatusProt.style.color = '#15803d';
                                    badgeStatusProt.textContent = '✅ Histórico anterior carregado do GSUS';
                                }
                            }
                            atualizarAvisoReversaoProt();
                            return c;
                        })
                        .catch((err) => {
                            promessaCtxAtendimento = null;
                            throw err;
                        });
                }
                return promessaCtxAtendimento;
            };

            const obterEstadoReversaoPontual = () => {
                const protCampos = (ctxAtendimentoCache?.dadosUltimoProt?.campos || bkpLocalProt?.campos || {});
                const veioDesarmSim = normalizarTexto(protCampos['durante o atendimento foi necessario procedimento de desarmamento']?.valor || '') === 'sim';
                const veioEncamPsiqSim = normalizarTexto(protCampos['o paciente foi encaminhado para ambulatorio de psiquiatria']?.valor || '') === 'sim';
                return {
                    reverterDesarm: !precisaDesarmamentoEtapa3 && (veioDesarmSim || Boolean(flagsPontuaisAntigas?.desarmamento)),
                    reverterPsiq: !precisaDesarmamentoEtapa3 && (veioEncamPsiqSim || Boolean(flagsPontuaisAntigas?.encaminhamentoPsiq))
                };
            };

            const atualizarAvisoReversaoProt = () => {
                if (!avisoReversaoProtEl) return;
                if (precisaDesarmamentoEtapa3) {
                    avisoReversaoProtEl.style.display = 'block';
                    avisoReversaoProtEl.innerHTML = `🚨 <b>Critério Etapa 3 atingido:</b> O sistema marcará automaticamente <b>Procedimento de Desarmamento = Sim</b> e <b>Encaminhamento para Psiquiatria = Sim</b> no Relatório Obrigatório hoje (e reverterá no próximo atendimento).`;
                    return;
                }
                const { reverterDesarm, reverterPsiq } = obterEstadoReversaoPontual();
                if (reverterDesarm || reverterPsiq) {
                    avisoReversaoProtEl.style.display = 'block';
                    avisoReversaoProtEl.innerHTML = `🔄 <b>Ajuste Automático:</b> No atendimento anterior, <b>${[
                        reverterDesarm ? 'Porte de Arma (Desarmamento)' : '',
                        reverterPsiq ? 'Encaminhamento p/ Psiquiatria' : ''
                    ].filter(Boolean).join(' e ')}</b> estava(m) como <b>Sim</b>. O sistema vai reverter para <b>Não</b> automaticamente hoje.`;
                } else {
                    avisoReversaoProtEl.style.display = 'none';
                }
            };

            // Se a presença já estiver confirmada, já puxa o contexto e o último protocolo em segundo plano sem risco de admitir sem querer
            if (isPresencaConfirmada(ag)) {
                obterContextoUnicoTrauma().catch(() => {});
            } else {
                atualizarAvisoReversaoProt();
            }

            // Mescla os dados do histórico do protocolo (364/363) com os dados funcionais preenchidos na Seção 1 do Pós-Trauma
            const montarDadosProtMescladosComSecao1 = (dadosBaseProt) => {
                const campos = { ...(dadosBaseProt?.campos || bkpLocalProt?.campos || {}) };
                const tipoUsr = modal.querySelector('#tr-tipo-usuario')?.value || '';
                const postoVal = modal.querySelector('#tr-posto')?.value?.trim() || '';
                const unidadeVal = modal.querySelector('#tr-unidade')?.value?.trim() || '';
                const condVal = modal.querySelector('input[name="tr-condicao"]:checked')?.value || '';
                const ativVal = modal.querySelector('input[name="tr-atividade"]:checked')?.value || '';

                if (tipoUsr && !campos['tipo de usuario']) {
                    campos['tipo de usuario'] = { valor: tipoUsr, textoComp: '' };
                }
                if (postoVal) {
                    campos['posto / graduacao / cargo'] = { valor: postoVal, textoComp: campos['posto / graduacao / cargo']?.textoComp || '' };
                }
                if (unidadeVal) {
                    campos['unidade'] = { valor: unidadeVal, textoComp: campos['unidade']?.textoComp || '' };
                }
                if (condVal) {
                    campos['condicao funcional'] = { valor: condVal, textoComp: '' };
                }
                if (ativVal) {
                    const mapAtiv = ativVal === 'Administrativo' ? 'Administrativo / Atividade Meio' : 'Operacional / Atividade Fim';
                    campos['tipo de trabalho'] = { valor: mapAtiv, textoComp: '' };
                }
                if (!campos['atendimento']) {
                    campos['atendimento'] = { valor: 'Presencial', textoComp: '' };
                }
                if (!campos['modalidade']) {
                    campos['modalidade'] = { valor: 'Individual', textoComp: '' };
                }

                return {
                    ...(dadosBaseProt || bkpLocalProt || {}),
                    codPaciente: prontLimpo,
                    isDependente: selTipoProt?.value === '363',
                    campos
                };
            };

            const obterAjustesProtTrauma = async (ctxRef) => {
                const codProt = selTipoProt?.value || '364';
                let anosServ = anosServCache;
                const tempoDigitado = String(modal.querySelector('#tr-tempo')?.value || '').match(/\d+/);
                if (tempoDigitado) {
                    anosServ = parseInt(tempoDigitado[0], 10);
                } else if (codProt === '364' && (anosServ === null || anosServ === undefined)) {
                    const resT = await resolverTempoServicoServidor(prontLimpo, ag.nome, false, false);
                    if (resT) anosServ = resT.anos;
                }

                const idadeDigitada = modal.querySelector('#tr-idade')?.value?.trim() || ctxRef?.idade || '';
                const ajustes = {
                    idadeTexto: idadeDigitada,
                    anosServico: anosServ
                };

                const { reverterDesarm, reverterPsiq } = obterEstadoReversaoPontual();
                if (precisaDesarmamentoEtapa3) {
                    ajustes.forcarDesarmamentoSim = true;
                    ajustes.forcarEncaminhamentoPsiqSim = true;
                } else {
                    if (reverterDesarm) ajustes.forcarDesarmamentoSim = false;
                    if (reverterPsiq) ajustes.forcarEncaminhamentoPsiqSim = false;
                }
                return ajustes;
            };

            const carregarDocProtocoloPreparadoTrauma = async (codFormulario) => {
                const ctx = await obterContextoUnicoTrauma();
                const paramRet = serializarJsonImune({
                    arquivoSubtipoDocumento: '0',
                    tipoAtendimento: '2',
                    codSituacao: '1',
                    apenasEasUtilizacaoLogada: '',
                    ordenacao: '',
                    ordenacaoInversa: false,
                    indice: '1',
                    totalRegistros: ''
                });
                const urlCarregar = `/gsus-integrado/preencherFormularioPersonalizado.do?action=carregarInterfacePreencherFormulario` +
                    `&codFormularioPersonalizado=${codFormulario}&parametrosRetorno=${encodeURIComponent(paramRet)}${ctx.dtoParams}`;
                const resp = await fetch(urlCarregar);
                const html = await resp.text();
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const form = doc.querySelector('form[name="preencherFormularioPersonalizadoForm"]');
                if (!form) {
                    throw new Error(`Não foi possível carregar o Relatório Obrigatório (${codFormulario}).`);
                }
                const dadosProtMesclados = montarDadosProtMescladosComSecao1(ctx.dadosUltimoProt);
                const ajustes = await obterAjustesProtTrauma(ctx);
                aplicarCamposNoDomVirtualProtocolo(doc, dadosProtMesclados, ajustes);
                return { doc, form, ctx };
            };

            const atualizarEstiloRadiosProtTrauma = () => {
                const isSim = radioProtSim?.checked;
                if (lblProtNao) {
                    lblProtNao.style.borderColor = isSim ? '#cbd5e1' : '#1b7a46';
                    lblProtNao.style.background = isSim ? '#fff' : '#f0fdf4';
                }
                if (lblProtSim) {
                    lblProtSim.style.borderColor = isSim ? '#7d3c98' : '#cbd5e1';
                    lblProtSim.style.background = isSim ? '#faf5ff' : '#fff';
                }
            };

            const montarEditorProtocoloInlineTrauma = async (forcarRecarregar = false) => {
                const codProt = selTipoProt.value;
                if (edicaoCustomizadaProtDoc && edicaoCustomizadaProtDoc.codFormulario === codProt && !forcarRecarregar) {
                    boxEditarProt.style.display = 'block';
                    return;
                }

                boxEditarProt.style.display = 'block';
                boxEditarProt.innerHTML = `<div style="color:#6b21a8; padding:10px;">⏳ Carregando campos do Relatório Obrigatório (${codProt}) do GSUS...</div>`;

                try {
                    const { doc } = await carregarDocProtocoloPreparadoTrauma(codProt);
                    edicaoCustomizadaProtDoc = { codFormulario: codProt, valoresPorTr: new Map() };

                    const linhasEditaveis = [];
                    let idx = 0;

                    doc.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] tr').forEach(tr => {
                        const tdLabel = tr.querySelector('td.form_label_left');
                        if (!tdLabel) return;
                        const labelTxt = (tdLabel.textContent || '').replace(/\s+/g, ' ').trim().replace(/:$/, '');
                        const labelNorm = normalizarTexto(labelTxt);
                        if (!labelNorm || labelNorm === 'texto complementar') return;

                        const sel = tr.querySelector('select');
                        const radios = Array.from(tr.querySelectorAll('input[type="radio"]'));
                        const inpText = tr.querySelector('input[type="text"], textarea:not([id^="textoComplementar"])');
                        const proxTr = tr.nextElementSibling;
                        const taComp = (proxTr && proxTr.id && proxTr.id.startsWith('linhaTextoComplementar'))
                            ? proxTr.querySelector('textarea')
                            : null;

                        if (!sel && radios.length === 0 && !inpText && !taComp) return;

                        const key = `campo_${idx++}`;
                        let tipo = 'text';
                        let valorAtual = '';
                        let opcoes = [];

                        if (sel) {
                            tipo = 'select';
                            valorAtual = sel.value;
                            opcoes = Array.from(sel.options).map(o => ({ value: o.value, text: o.textContent.trim() }));
                        } else if (radios.length > 0) {
                            tipo = 'radio';
                            const marcado = radios.find(r => r.checked);
                            valorAtual = marcado ? marcado.value : '';
                            opcoes = radios.map(r => {
                                const tdR = r.closest('td');
                                const tdT = tdR ? tdR.nextElementSibling : null;
                                return { value: r.value, text: (tdT?.textContent || r.value).trim() };
                            });
                        } else if (inpText) {
                            tipo = inpText.tagName === 'TEXTAREA' ? 'textarea' : 'text';
                            valorAtual = inpText.value || '';
                        }

                        const compAtual = taComp ? (taComp.value || '') : '';
                        edicaoCustomizadaProtDoc.valoresPorTr.set(key, {
                            labelNorm,
                            tipo,
                            valor: valorAtual,
                            textoOpcao: tipo === 'select'
                                ? (opcoes.find(o => o.value === valorAtual)?.text || '')
                                : (tipo === 'radio' ? (opcoes.find(o => o.value === valorAtual)?.text || '') : valorAtual),
                            comp: compAtual,
                            temComp: Boolean(taComp),
                            opcoes
                        });

                        let controleHtml = '';
                        if (tipo === 'select') {
                            controleHtml = `<select class="tr-prot-edit-ctrl" data-key="${key}" data-part="valor" style="width:100%; padding:5px 7px; border:1px solid #cbd5e1; border-radius:4px; font-size:11.5px; background:#fff;">
                                ${opcoes.map(o => `<option value="${o.value}" ${o.value === valorAtual ? 'selected' : ''}>${o.text}</option>`).join('')}
                            </select>`;
                        } else if (tipo === 'radio') {
                            controleHtml = `<div style="display:flex; flex-wrap:wrap; gap:10px;">
                                ${opcoes.map(o => `
                                    <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer; font-size:11.5px;">
                                        <input type="radio" name="tr_prot_rad_${key}" class="tr-prot-edit-ctrl" data-key="${key}" data-part="valor" value="${o.value}" ${o.value === valorAtual ? 'checked' : ''}>
                                        <span>${o.text}</span>
                                    </label>
                                `).join('')}
                            </div>`;
                        } else if (tipo === 'textarea') {
                            controleHtml = `<textarea class="tr-prot-edit-ctrl" data-key="${key}" data-part="valor" rows="2" style="width:100%; box-sizing:border-box; padding:5px 7px; border:1px solid #cbd5e1; border-radius:4px; font-size:11.5px; font-family:inherit;">${valorAtual}</textarea>`;
                        } else if (inpText) {
                            controleHtml = `<input type="text" class="tr-prot-edit-ctrl" data-key="${key}" data-part="valor" value="${valorAtual.replace(/"/g, '&quot;')}" style="width:100%; box-sizing:border-box; padding:5px 7px; border:1px solid #cbd5e1; border-radius:4px; font-size:11.5px;">`;
                        }

                        const compHtml = taComp
                            ? `<textarea class="tr-prot-edit-ctrl" data-key="${key}" data-part="comp" rows="1" placeholder="Texto complementar (se necessário)..." style="width:100%; box-sizing:border-box; margin-top:5px; padding:4px 7px; border:1px dashed #cbd5e1; border-radius:4px; font-size:11px; font-family:inherit;">${compAtual}</textarea>`
                            : '';

                        linhasEditaveis.push(`
                            <div style="background:#fff; border:1px solid #e9d5ff; border-radius:6px; padding:7px 9px;">
                                <div style="font-size:11px; font-weight:700; color:#581c87; margin-bottom:4px;">${labelTxt}</div>
                                ${controleHtml}
                                ${compHtml}
                            </div>
                        `);
                    });

                    boxEditarProt.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                            <span style="font-weight:700; color:#6b21a8;">✏️ Respondendo / Editando Relatório Obrigatório (${codProt}) — será salvo automaticamente junto com o Pós-Trauma:</span>
                            <button type="button" id="btn-tr-fechar-editar-prot" title="Minimizar painel (suas alterações continuam mantidas)" style="border:none; background:#ede9fe; border-radius:4px; padding:2px 8px; cursor:pointer; font-size:11.5px; color:#6b21a8; font-weight:bold;">Minimizar ▲</button>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px; max-height:340px; overflow-y:auto; padding-right:2px;">
                            ${linhasEditaveis.join('')}
                        </div>
                    `;

                    if (badgeStatusProt) {
                        badgeStatusProt.style.background = '#ede9fe';
                        badgeStatusProt.style.color = '#6b21a8';
                        badgeStatusProt.textContent = '✏️ Campos carregados e prontos para salvar';
                    }

                    boxEditarProt.querySelector('#btn-tr-fechar-editar-prot').onclick = () => {
                        boxEditarProt.style.display = 'none';
                    };

                    boxEditarProt.querySelectorAll('.tr-prot-edit-ctrl').forEach(ctrl => {
                        const sync = () => {
                            const entry = edicaoCustomizadaProtDoc.valoresPorTr.get(ctrl.dataset.key);
                            if (!entry) return;
                            if (ctrl.dataset.part === 'valor') {
                                entry.valor = ctrl.value;
                                if (entry.tipo === 'select' || entry.tipo === 'radio') {
                                    entry.textoOpcao = entry.opcoes.find(o => o.value === ctrl.value)?.text || '';
                                } else {
                                    entry.textoOpcao = ctrl.value;
                                }
                            } else if (ctrl.dataset.part === 'comp') {
                                entry.comp = ctrl.value;
                            }
                        };
                        ctrl.addEventListener('change', sync);
                        ctrl.addEventListener('input', sync);
                    });
                } catch (err) {
                    if (err?.codigo === 'PERMISSAO_ACESSO_NECESSARIA') {
                        boxEditarProt.innerHTML = `
                            <div style="color:#92400e; background:#fffbeb; border:1px solid #fcd34d; padding:10px; border-radius:6px; font-size:12px;">
                                🔒 O GSUS exige justificativa de acesso ao prontuário deste paciente antes de abrir os formulários.
                                <button type="button" id="btn-tr-justificar-pront" style="margin-left:8px; padding:4px 10px; background:#d97706; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;">Abrir Justificativa</button>
                            </div>
                        `;
                        boxEditarProt.querySelector('#btn-tr-justificar-pront')?.addEventListener('click', () => {
                            localStorage.setItem(chaveRascunho, serializarJsonImune(coletarRespostas()));
                            overlay.remove();
                            irParaPesquisarProntuarioComJustificativa(prontLimpo);
                        });
                        return;
                    }
                    boxEditarProt.innerHTML = `<div style="color:#b91c1c; font-size:11.5px;">❌ ${err?.message || String(err)}</div>`;
                }
            };

            const aplicarEdicaoCustomizadaProtNoDocTrauma = (doc) => {
                if (!edicaoCustomizadaProtDoc || edicaoCustomizadaProtDoc.codFormulario !== selTipoProt.value) {
                    return false;
                }
                let idx = 0;
                const camposParaBackup = {};

                doc.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] tr').forEach(tr => {
                    const tdLabel = tr.querySelector('td.form_label_left');
                    if (!tdLabel) return;
                    let labelNorm = normalizarTexto(tdLabel.textContent);
                    if (!labelNorm || labelNorm === 'texto complementar') return;

                    const sel = tr.querySelector('select');
                    const radios = Array.from(tr.querySelectorAll('input[type="radio"]'));
                    const inpText = tr.querySelector('input[type="text"], textarea:not([id^="textoComplementar"])');
                    const proxTr = tr.nextElementSibling;
                    const taComp = (proxTr && proxTr.id && proxTr.id.startsWith('linhaTextoComplementar'))
                        ? proxTr.querySelector('textarea')
                        : null;

                    if (!sel && radios.length === 0 && !inpText && !taComp) return;

                    const key = `campo_${idx++}`;
                    const entry = edicaoCustomizadaProtDoc.valoresPorTr.get(key);
                    if (!entry) return;

                    if (sel && entry.tipo === 'select') {
                        sel.value = entry.valor;
                    } else if (radios.length > 0 && entry.tipo === 'radio') {
                        radios.forEach(r => {
                            r.checked = (r.value === entry.valor);
                        });
                        const hdn = doc.querySelector(`input[type="hidden"][name="${radios[0].name}"]`);
                        if (hdn) hdn.value = entry.valor;
                    } else if (inpText && (entry.tipo === 'text' || entry.tipo === 'textarea')) {
                        inpText.value = entry.valor;
                    }

                    if (taComp && entry.temComp) {
                        taComp.value = entry.comp || '';
                    }

                    if (labelNorm === 'fihos') labelNorm = 'filhos';
                    if (labelNorm === 'qual comportamento suicida') labelNorm = 'comportamento suicida';
                    if (entry.textoOpcao && labelNorm !== 'idade' && labelNorm !== 'tempo de servico (em anos)') {
                        camposParaBackup[labelNorm] = {
                            valor: String(entry.textoOpcao).trim(),
                            textoComp: String(entry.comp || '').trim()
                        };
                    }
                });

                // Salva backup local dos campos respondidos para os próximos atendimentos
                if (prontLimpo && Object.keys(camposParaBackup).length > 0) {
                    try {
                        localStorage.setItem(`gsus_backup_campos_prot_${prontLimpo}`, serializarJsonImune({
                            codPaciente: prontLimpo,
                            isDependente: selTipoProt.value === '363',
                            campos: camposParaBackup
                        }));
                    } catch (e) {}
                }
                return true;
            };

            if (radioProtNao) {
                radioProtNao.onchange = () => {
                    atualizarEstiloRadiosProtTrauma();
                    boxEditarProt.style.display = 'none';
                };
            }

            if (radioProtSim) {
                radioProtSim.onchange = async () => {
                    atualizarEstiloRadiosProtTrauma();
                    await montarEditorProtocoloInlineTrauma(false);
                };
            }

            selTipoProt.onchange = async () => {
                edicaoCustomizadaProtDoc = null;
                if (radioProtSim?.checked || boxEditarProt.style.display === 'block') {
                    await montarEditorProtocoloInlineTrauma(true);
                }
            };

            corpo.querySelector('#btn-tr-conferir-prot').onclick = async () => {
                if (boxEditarProt.style.display === 'block' && edicaoCustomizadaProtDoc?.codFormulario === selTipoProt.value) {
                    boxEditarProt.style.display = 'none';
                    return;
                }
                if (radioProtSim) radioProtSim.checked = true;
                atualizarEstiloRadiosProtTrauma();
                await montarEditorProtocoloInlineTrauma(false);
            };

            // =================================================================
            // CÁLCULO CLÍNICO AUTOMÁTICO E BUSCA DE HORÁRIOS DE RETORNO
            // =================================================================
            const calcularDataAlvoStr = (diasAdd) => {
                const baseDt = parseDataBR(ag.data) || new Date();
                const alvoDt = adicionarDias(baseDt, diasAdd);
                if (alvoDt.getDay() === 6) alvoDt.setDate(alvoDt.getDate() + 2);
                else if (alvoDt.getDay() === 0) alvoDt.setDate(alvoDt.getDate() + 1);
                return formatarDataBR(alvoDt);
            };

            const atualizarDataAlvoDisplay = () => {
                const diasSel = parseInt(modal.querySelector('#tr-prazo-dias')?.value || '30', 10);
                const inpDataAlvo = modal.querySelector('#tr-data-alvo-retorno');
                if (inpDataAlvo) {
                    const dtStr = calcularDataAlvoStr(diasSel);
                    inpDataAlvo.value = `${nomeDiaSemanaCurto(dtStr)} ${dtStr}`;
                }
            };

            const atualizarPainelClinico = () => {
                const etapa = modal.querySelector('input[name="tr-atendimento"]:checked')?.value || 'Etapa 1 (24 – 72h • Obrigatória)';
                const isEtapa1 = etapa.startsWith('Etapa 1');
                const isEtapa2 = etapa.startsWith('Etapa 2');

                const boxApres = modal.querySelector('#box-apresentacao-trauma');
                if (boxApres) boxApres.style.display = isEtapa1 ? 'block' : 'none';

                let totalSintomas = 0;
                let categoriasZeradas = 0;
                let todasCategoriasComMinimo2 = true;

                DADOS_QUESTIONARIO_TRAUMA.categoriasSintomas.forEach(cat => {
                    const qtd = modal.querySelectorAll(`.chk-sintoma-trauma[data-cat="${cat.id}"]:checked`).length;
                    totalSintomas += qtd;
                    if (qtd === 0) categoriasZeradas++;
                    if (qtd < 2) todasCategoriasComMinimo2 = false;

                    const badge = modal.querySelector(`#badge-cat-${cat.id}`);
                    if (badge) {
                        badge.innerText = `${qtd} marcado(s)`;
                        badge.style.background = qtd > 0 ? '#fef3c7' : '#f1f5f9';
                        badge.style.color = qtd > 0 ? '#92400e' : '#334155';
                    }
                });

                const resumoEl = modal.querySelector('#resumo-contagem-sintomas');
                const condutaEl = modal.querySelector('#conduta-automatica-trauma');
                const painelRetornoEl = modal.querySelector('#painel-orientacao-retorno');
                const selPrazoEl = modal.querySelector('#tr-prazo-dias');

                resumoEl.innerHTML = `📊 Total de sintomas marcados: <b>${totalSintomas}</b> (${etapa})`;
                precisaDesarmamentoEtapa3 = false;

                const setReagRadio = (name, val) => {
                    if (reagEditadoManualmente) return;
                    const r = modal.querySelector(`input[name="${name}"][value="${val}"]`);
                    if (r) r.checked = true;
                };

                if (isEtapa1) {
                    if (totalSintomas >= 9) {
                        diasRecomendadosAuto = 15;
                        setReagRadio('tr-reag-etapa2', 'Sim');
                        setReagRadio('tr-reag-etapa3', 'Não');
                        condutaEl.innerText = '⚠️ ≥ 9 sintomas → Indicar Etapa 2 (15º – 20º dia)';
                        condutaEl.style.background = '#fef2f2';
                        condutaEl.style.borderColor = '#f87171';
                        condutaEl.style.color = '#991b1b';

                        const detalheCats = categoriasZeradas > 0
                            ? ` (${4 - categoriasZeradas} de 4 categorias com sintomas)`
                            : ' distribuídos nas 4 categorias';

                        if (painelRetornoEl) {
                            painelRetornoEl.style.background = '#fef2f2';
                            painelRetornoEl.style.border = '1px solid #fecaca';
                            painelRetornoEl.style.color = '#991b1b';
                            painelRetornoEl.innerHTML = `⚠️ <b>Etapa 2 Indicada (15º – 20º dia):</b> O militar apresentou <b>${totalSintomas} sintomas</b>${detalheCats}. Agendar retorno preferencialmente entre o <b>15º e o 20º dia</b>.`;
                        }
                    } else {
                        diasRecomendadosAuto = 30;
                        setReagRadio('tr-reag-etapa2', 'Não');
                        setReagRadio('tr-reag-etapa3', 'Sim');
                        condutaEl.innerText = '📅 Etapa 1 concluída → Agendar Etapa 3 Obrigatória (30º – 40º dia)';
                        condutaEl.style.background = '#fff';
                        condutaEl.style.borderColor = '#93c5fd';
                        condutaEl.style.color = '#1e40af';

                        if (painelRetornoEl) {
                            painelRetornoEl.style.background = '#eff6ff';
                            painelRetornoEl.style.border = '1px solid #bfdbfe';
                            painelRetornoEl.style.color = '#1e3a8a';
                            painelRetornoEl.innerHTML = `📅 <b>Seguimento Padrão (30º – 40º dia):</b> O militar apresentou <b>${totalSintomas} sintoma(s)</b> (sem indicação imediata para Etapa 2). Agendar diretamente a <b>Etapa 3 • Obrigatória (30º – 40º dia)</b>.`;
                        }
                    }
                } else if (isEtapa2) {
                    const totalAnterior = typeof salvo.ultimoTotalSintomas === 'number' ? salvo.ultimoTotalSintomas : null;
                    const comparativoTxt = totalAnterior !== null
                        ? ` (Etapa 1: <b>${totalAnterior}</b> → Etapa 2: <b>${totalSintomas}</b>)`
                        : ` (Atual: <b>${totalSintomas} sintoma(s)</b>)`;

                    diasRecomendadosAuto = 15;
                    setReagRadio('tr-reag-etapa2', 'Não');
                    setReagRadio('tr-reag-etapa3', 'Sim');
                    condutaEl.innerText = '🔄 Etapa 2 (15º – 20º dia) → Avaliar persistência/agravamento e agendar Etapa 3 (30º – 40º dia)';
                    condutaEl.style.background = '#fffbeb';
                    condutaEl.style.borderColor = '#fbbf24';
                    condutaEl.style.color = '#92400e';

                    if (painelRetornoEl) {
                        painelRetornoEl.style.background = '#fffbeb';
                        painelRetornoEl.style.border = '1px solid #fde68a';
                        painelRetornoEl.style.color = '#92400e';
                        painelRetornoEl.innerHTML = `🔄 <b>Reavaliação da Etapa 2${comparativoTxt}:</b> Avaliar persistência, agravamento, risco e proteção. Agendar a <b>Etapa 3 • Obrigatória (30º – 40º dia)</b> (~15 dias após este atendimento).`;
                    }
                } else {
                    diasRecomendadosAuto = 30;
                    setReagRadio('tr-reag-etapa2', 'Não');
                    setReagRadio('tr-reag-etapa3', 'Não');
                    if (todasCategoriasComMinimo2) {
                        precisaDesarmamentoEtapa3 = true;
                        condutaEl.innerText = '🚨 Etapa 3 (≥ 2 sintomas/categoria) → Desarmamento e encaminhamento p/ Psiquiatria';
                        condutaEl.style.background = '#fef2f2';
                        condutaEl.style.borderColor = '#dc2626';
                        condutaEl.style.color = '#991b1b';

                        if (painelRetornoEl) {
                            painelRetornoEl.style.background = '#fef2f2';
                            painelRetornoEl.style.border = '1px solid #f87171';
                            painelRetornoEl.style.color = '#991b1b';
                            painelRetornoEl.innerHTML = `🚨 <b>Etapa 3 • Monitoramento Preventivo ao TEPT:</b> Militar mantém <b>≥ 2 sintomas em cada uma das 4 categorias</b>. Proceder com <b>desarmamento</b>, <b>encaminhamento para Psiquiatria</b> e definir continuidade terapêutica.`;
                        }
                    } else {
                        condutaEl.innerText = '✅ Etapa 3 (30º – 40º dia) → Monitoramento preventivo concluído (decisão sobre continuidade)';
                        condutaEl.style.background = '#f0fdf4';
                        condutaEl.style.borderColor = '#4ade80';
                        condutaEl.style.color = '#166534';

                        if (painelRetornoEl) {
                            painelRetornoEl.style.background = '#f0fdf4';
                            painelRetornoEl.style.border = '1px solid #bbf7d0';
                            painelRetornoEl.style.color = '#166534';
                            painelRetornoEl.innerHTML = `✅ <b>Etapa 3 • Monitoramento Preventivo Concluído:</b> Militar com <b>${totalSintomas} sintoma(s)</b> (abaixo do critério de desarmamento). Registrar decisão sobre alta do protocolo ou continuidade do cuidado.`;
                        }
                    }
                }

                atualizarAvisoReversaoProt();

                if (selPrazoEl && !prazoEditadoManualmente) {
                    selPrazoEl.value = String(diasRecomendadosAuto);
                }
                atualizarDataAlvoDisplay();
            };

            const buscarESugerirHorariosRetorno = async () => {
                const listaEl = modal.querySelector('#lista-sugestoes-retorno');
                const diasSel = parseInt(modal.querySelector('#tr-prazo-dias')?.value || '30', 10);
                const incluirBloq = modal.querySelector('#tr-incluir-bloq-retorno')?.checked ?? true;
                const etapaAtual = modal.querySelector('input[name="tr-atendimento"]:checked')?.value || 'Etapa 1 (24 – 72h • Obrigatória)';

                let proximaEtapa = 'Etapa 3 (30º – 40º dia)';
                if (etapaAtual.startsWith('Etapa 1')) {
                    proximaEtapa = diasSel <= 22 ? 'Etapa 2 (15º – 20º dia)' : 'Etapa 3 (30º – 40º dia)';
                } else if (etapaAtual.startsWith('Etapa 2')) {
                    proximaEtapa = 'Etapa 3 (30º – 40º dia)';
                } else {
                    proximaEtapa = 'Continuidade Pós-Ocorrência';
                }

                const baseDt = parseDataBR(ag.data) || new Date();
                const alvoDt = adicionarDias(baseDt, diasSel);
                const inicioSemanaAlvo = getInicioSemana(alvoDt);
                const dataIniBusca = formatarDataBR(inicioSemanaAlvo);
                const dataFimBusca = formatarDataBR(adicionarDias(inicioSemanaAlvo, 11));

                listaEl.innerHTML = `<div style="text-align:center; padding:18px; color:#165C9F;">⏳ Consultando disponibilidade na sua agenda (${dataIniBusca} a ${dataFimBusca})...</div>`;

                try {
                    const profAlvo = (ag.profissional || detectarUsuarioLogadoTopo() || '').toUpperCase();
                    const idBuscaProf = await buscarIdProfissionalPorNome(profAlvo) || CONFIG.idProfissional;
                    const [ofertas, mapaBloq] = await Promise.all([
                        buscarOfertasDaSemana(idBuscaProf, dataIniBusca, dataFimBusca, 25),
                        buscarMapaMotivosBloqueio(dataIniBusca, dataFimBusca, profAlvo)
                    ]);

                    const alvoMs = alvoDt.getTime();
                    const horaOriginal5 = String(ag.hora || '').slice(0, 5);
                    const diaSemanaOriginal = baseDt.getDay();

                    const candidatas = (ofertas || [])
                        .filter(o => {
                            const s = (o.situacao || '').toLowerCase();
                            return s.includes('livre') || (incluirBloq && s.includes('bloqueado'));
                        })
                        .map(o => {
                            const dtO = parseDataBR(o.data);
                            const diffDias = dtO ? Math.round((dtO.getTime() - alvoMs) / 86400000) : 999;
                            const isLivre = (o.situacao || '').toLowerCase().includes('livre');
                            const mesmoHorario = horaOriginal5 && o.horaInicio.startsWith(horaOriginal5);
                            const mesmoDiaSemana = dtO && dtO.getDay() === diaSemanaOriginal;
                            const motivoBloq = !isLivre ? (mapaBloq.get(o.codOfertaHorario) || mapaBloq.get(`DT_${o.data} ${o.horaInicio}`) || '') : '';
                            return { ...o, dtO, diffDias, absDias: Math.abs(diffDias), isLivre, mesmoHorario, mesmoDiaSemana, motivoBloq };
                        })
                        .sort((a, b) => {
                            if (a.isLivre !== b.isLivre) return a.isLivre ? -1 : 1;
                            if (a.absDias !== b.absDias) return a.absDias - b.absDias;
                            if (a.mesmoHorario !== b.mesmoHorario) return a.mesmoHorario ? -1 : 1;
                            return (a.dtO - b.dtO) || a.horaInicio.localeCompare(b.horaInicio);
                        });

                    if (candidatas.length === 0) {
                        listaEl.innerHTML = `<div style="background:#fff; border:1px solid #cbd5e1; border-radius:6px; padding:12px; color:#64748b; text-align:center;">Nenhum horário livre ou bloqueado encontrado entre <b>${dataIniBusca}</b> e <b>${dataFimBusca}</b>.</div>`;
                        return;
                    }

                    const topSugestoes = candidatas.slice(0, 12);
                    listaEl.innerHTML = `
                        <div style="font-size:11px; color:#475569; margin-bottom:6px;">
                            Mostrando as <b>${topSugestoes.length}</b> melhores opções para <b>${proximaEtapa}</b> próximas a <b>${formatarDataBR(alvoDt)}</b> (${profAlvo}):
                        </div>
                        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap:7px;">
                            ${topSugestoes.map((of, idx) => {
                                const tagRel = of.diffDias === 0
                                    ? '🎯 Data exata'
                                    : (of.diffDias > 0 ? `+${of.diffDias}d` : `${of.diffDias}d`);
                                const tagHora = of.mesmoHorario ? ' • 🕒 Mesmo horário' : '';
                                const bgCard = of.isLivre ? '#ffffff' : '#fefce8';
                                const borderCard = of.isLivre ? '#86efac' : '#fde047';
                                const btnCor = of.isLivre ? '#1b7a46' : '#d97706';
                                const btnTxt = of.isLivre ? '✓ Agendar' : '🔓 Desbloq. e Agendar';

                                return `
                                    <div style="background:${bgCard}; border:1px solid ${borderCard}; border-radius:7px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                        <div style="min-width:0;">
                                            <div style="font-weight:700; color:#0f172a; font-size:12px;">
                                                ${nomeDiaSemanaCurto(of.data)} ${of.data} às ${of.horaInicio}
                                            </div>
                                            <div style="font-size:10.5px; color:${of.isLivre ? '#15803d' : '#92400e'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${of.motivoBloq || of.situacao}">
                                                ${of.isLivre ? '✅ Livre' : `🔒 Bloq.${of.motivoBloq ? ` (${abreviarMotivo(of.motivoBloq)})` : ''}`} • ${tagRel}${tagHora}
                                            </div>
                                        </div>
                                        <button type="button" class="btn-agendar-slot-trauma" data-idx="${idx}"
                                                style="padding:6px 10px; background:${btnCor}; color:#fff; border:none; border-radius:5px; cursor:pointer; font-weight:700; font-size:11px; white-space:nowrap; flex-shrink:0;">
                                            ${btnTxt}
                                        </button>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    `;

                    listaEl.querySelectorAll('.btn-agendar-slot-trauma').forEach(btn => {
                        btn.onclick = async () => {
                            const ofEscolhida = topSugestoes[parseInt(btn.dataset.idx, 10)];
                            if (!ofEscolhida) return;

                            const msgConf =
                                `📅 Confirmar Agendamento de Retorno?\n\n` +
                                `Paciente: ${ag.nome} (Pront: ${ag.prontuario})\n` +
                                `Etapa: ${proximaEtapa}\n` +
                                `Data/Hora: ${nomeDiaSemanaCurto(ofEscolhida.data)} ${ofEscolhida.data} às ${ofEscolhida.horaInicio}` +
                                (!ofEscolhida.isLivre ? `\n\n🔒 Este horário está bloqueado e será desbloqueado automaticamente.` : '');

                            if (!confirm(msgConf)) return;

                            btn.disabled = true;
                            btn.innerText = '⏳ Agendando...';

                            try {
                                await agendarPacienteNoGSUS(ofEscolhida, prontLimpo, `Pós-ocorrência (${proximaEtapa})`);
                                localStorage.setItem(chaveRascunho, serializarJsonImune(coletarRespostas()));
                                listaEl.innerHTML = `
                                    <div style="background:#dcfce7; border:1px solid #4ade80; color:#14532d; padding:12px 14px; border-radius:7px; font-weight:700; text-align:center;">
                                        ✅ ${proximaEtapa} agendada com sucesso para ${nomeDiaSemanaCurto(ofEscolhida.data)} ${ofEscolhida.data} às ${ofEscolhida.horaInicio}!
                                    </div>
                                `;
                                if (typeof renderizarAgenda === 'function') renderizarAgenda();
                            } catch (err) {
                                alert(`❌ Não foi possível concluir o agendamento:\n\n${err.message}`);
                                btn.disabled = false;
                                btn.innerText = ofEscolhida.isLivre ? '✓ Agendar' : '🔓 Desbloq. e Agendar';
                            }
                        };
                    });
                } catch (err) {
                    listaEl.innerHTML = `<div style="color:#b91c1c; padding:10px;">Erro ao consultar horários na agenda do GSUS.</div>`;
                }
            };

            // Automatização de Medicamentos Psiquiátricos e Lazer
            const chksMedicamentos = Array.from(modal.querySelectorAll('.chk-med-trauma'));
            const radioMedSim = modal.querySelector('input[name="tr-med-uso"][value="Sim"]');
            const radioMedNao = modal.querySelector('input[name="tr-med-uso"][value="Não"]');

            chksMedicamentos.forEach(chk => {
                chk.addEventListener('change', () => {
                    const algumMarcado = chksMedicamentos.some(c => c.checked);
                    if (algumMarcado && radioMedSim) radioMedSim.checked = true;
                    else if (!algumMarcado && radioMedNao) radioMedNao.checked = true;
                });
            });

            radioMedNao?.addEventListener('change', () => {
                if (radioMedNao.checked) chksMedicamentos.forEach(c => { c.checked = false; });
            });

            const chksLazer = Array.from(modal.querySelectorAll('.chk-lazer-trauma'));
            const radioLazerSim = modal.querySelector('input[name="tr-possui-lazer"][value="Sim"]');
            const radioLazerNao = modal.querySelector('input[name="tr-possui-lazer"][value="Não"]');

            chksLazer.forEach(chk => {
                chk.addEventListener('change', () => {
                    const algumMarcado = chksLazer.some(c => c.checked);
                    if (algumMarcado && radioLazerSim) radioLazerSim.checked = true;
                    else if (!algumMarcado && radioLazerNao) radioLazerNao.checked = true;
                });
            });

            modal.querySelectorAll('input[name="tr-reag-etapa2"], input[name="tr-reag-etapa3"]').forEach(r => {
                r.addEventListener('change', () => { reagEditadoManualmente = true; });
            });

            modal.querySelectorAll('input:not(.tr-prot-edit-ctrl)').forEach(inp => {
                if (inp.name !== 'tr-mudou-prot') {
                    inp.addEventListener('change', atualizarPainelClinico);
                }
            });

            modal.querySelector('#tr-prazo-dias').addEventListener('change', () => {
                prazoEditadoManualmente = true;
                atualizarDataAlvoDisplay();
                buscarESugerirHorariosRetorno();
            });
            modal.querySelector('#tr-incluir-bloq-retorno').addEventListener('change', buscarESugerirHorariosRetorno);
            modal.querySelector('#btn-buscar-horarios-retorno').onclick = buscarESugerirHorariosRetorno;

            atualizarPainelClinico();
            buscarESugerirHorariosRetorno();

            const coletarRespostas = () => {
                const sintomas = {};
                let totalSint = 0;
                DADOS_QUESTIONARIO_TRAUMA.categoriasSintomas.forEach(cat => {
                    const marc = Array.from(modal.querySelectorAll(`.chk-sintoma-trauma[data-cat="${cat.id}"]:checked`)).map(c => c.value);
                    sintomas[cat.id] = marc;
                    totalSint += marc.length;
                });
                return {
                    ultimoTotalSintomas: totalSint,
                    codProtEscolhido: selTipoProt?.value || '364',
                    tipoUsuario: modal.querySelector('#tr-tipo-usuario').value,
                    posto: modal.querySelector('#tr-posto').value.trim(),
                    tempoServico: modal.querySelector('#tr-tempo').value.trim(),
                    idade: modal.querySelector('#tr-idade').value.trim(),
                    unidade: modal.querySelector('#tr-unidade').value.trim(),
                    atividade: modal.querySelector('input[name="tr-atividade"]:checked')?.value || 'Operacional',
                    condicaoFuncional: modal.querySelector('input[name="tr-condicao"]:checked')?.value || 'Ativo',
                    atendimento: modal.querySelector('input[name="tr-atendimento"]:checked')?.value || '',
                    sintomas,
                    outrosSintomas: modal.querySelector('#tr-outros-sintomas').value.trim(),
                    visualInquietacao: modal.querySelector('#tr-visual-inquieta').checked,
                    visualVerborragia: modal.querySelector('#tr-visual-verborragia').checked,
                    relatoOcorrencia: modal.querySelector('#tr-relato-ocorrencia').value.trim(),
                    tiposOcorrencia: Array.from(modal.querySelectorAll('.chk-tipo-ocorrencia:checked')).map(c => c.value),
                    reincidencia: modal.querySelector('input[name="tr-reincidencia"]:checked')?.value || '',
                    exposicao: modal.querySelector('input[name="tr-exposicao"]:checked')?.value || '',
                    riscos: Array.from(modal.querySelectorAll('.chk-risco-trauma:checked')).map(c => c.value),
                    doencas: Array.from(modal.querySelectorAll('.chk-doenca-trauma:checked')).map(c => c.value),
                    usaMedicamento: modal.querySelector('input[name="tr-med-uso"]:checked')?.value || 'Não',
                    medicamentos: Array.from(modal.querySelectorAll('.chk-med-trauma:checked')).map(c => c.value),
                    sonoPadrao: Array.from(modal.querySelectorAll('.chk-sono-trauma:checked')).map(c => c.value),
                    sonoHoras: modal.querySelector('input[name="tr-sono-horas"]:checked')?.value || '',
                    alimentacao: modal.querySelector('input[name="tr-alimentacao"]:checked')?.value || 'Não',
                    subCigarro: modal.querySelector('input[name="tr-sub-cigarro"]:checked')?.value || 'Não usa',
                    subAlcool: modal.querySelector('input[name="tr-sub-alcool"]:checked')?.value || 'Não usa',
                    subPsico: modal.querySelector('input[name="tr-sub-psico"]:checked')?.value || 'Não usa',
                    subAumento: modal.querySelector('input[name="tr-sub-aumento"]:checked')?.value || 'Não',
                    exAntes: modal.querySelector('input[name="tr-ex-antes"]:checked')?.value || '',
                    exDepois: modal.querySelector('input[name="tr-ex-depois"]:checked')?.value || '',
                    redeAtiva: modal.querySelector('input[name="tr-rede-ativa"]:checked')?.value || '',
                    redeConversa: Array.from(modal.querySelectorAll('.chk-rede-trauma:checked')).map(c => c.value),
                    possuiLazer: modal.querySelector('input[name="tr-possui-lazer"]:checked')?.value || 'Sim',
                    lazer: Array.from(modal.querySelectorAll('.chk-lazer-trauma:checked')).map(c => c.value),
                    reagendarEtapa2: modal.querySelector('input[name="tr-reag-etapa2"]:checked')?.value || 'Não',
                    reagendarEtapa3: modal.querySelector('input[name="tr-reag-etapa3"]:checked')?.value || 'Não'
                };
            };

            modal.querySelector('#btn-salvar-rascunho-trauma').onclick = () => {
                localStorage.setItem(chaveRascunho, serializarJsonImune(coletarRespostas()));
                alert('✅ Rascunho do questionário salvo para este paciente!');
            };

            modal.querySelector('#btn-limpar-trauma').onclick = () => {
                if (!confirm('Deseja limpar todas as respostas deste questionário?')) return;
                localStorage.removeItem(chaveRascunho);
                overlay.remove();
                abrirModalQuestionarioTrauma(ag);
            };

            modal.querySelector('#btn-copiar-evolucao-trauma').onclick = () => {
                const r = coletarRespostas();
                localStorage.setItem(chaveRascunho, serializarJsonImune(r));

                const textoRelato = (r.relatoOcorrencia || '').trim();
                if (!textoRelato) {
                    alert('⚠️ Preencha primeiro o campo "3.1 Relato da Ocorrência (História Mórbida Atual)" antes de copiar.');
                    modal.querySelector('#tr-relato-ocorrencia')?.focus();
                    return;
                }

                navigator.clipboard?.writeText(textoRelato);
                alert('✅ Relato da Ocorrência copiado para a área de transferência!');
            };

            // =================================================================
            // SALVAMENTO INTEGRADO (1º EVOLUÇÃO -> 2º RELATÓRIO 364/363 -> 3º TRAUMA 365)
            // =================================================================
            const overlayProgresso = modal.querySelector('#overlay-progresso-trauma');
            const msgProgresso = modal.querySelector('#msg-progresso-trauma');
            const subProgresso = modal.querySelector('#sub-progresso-trauma');

            const mostrarProgressoTrauma = (msg, sub = 'Aguarde, não feche esta janela. Seus dados preenchidos estão preservados.') => {
                overlayProgresso.style.display = 'flex';
                msgProgresso.innerHTML = msg;
                subProgresso.innerHTML = sub;
            };

            const ocultarProgressoTrauma = () => {
                overlayProgresso.style.display = 'none';
            };

            const executarSalvamentoTraumaGSUS = async (irParaAssinatura = true) => {
                const r = coletarRespostas();
                localStorage.setItem(chaveRascunho, serializarJsonImune(r));

                const relato = (r.relatoOcorrencia || '').trim();
                if (!relato) {
                    alert('⚠️ Preencha o campo "3.1 Relato da Ocorrência" antes de enviar ao GSUS (ele será gravado na História Mórbida Atual).');
                    modal.querySelector('#tr-relato-ocorrencia')?.focus();
                    return;
                }

                const codProtEscolhido = selTipoProt?.value || '364';
                const mudouRelatorio = radioProtSim?.checked;
                const condutaTexto = modal.querySelector('#conduta-automatica-trauma')?.innerText.trim() || 'Acompanhamento pós-ocorrência potencialmente traumática (Diretriz 008/2026).';
                const totalEtapas = irParaAssinatura ? 4 : 3;

                // Se marcou "Editar aqui" mas ainda não abriu/carregou os campos, abre para ele conferir antes
                if (mudouRelatorio && (!edicaoCustomizadaProtDoc || edicaoCustomizadaProtDoc.codFormulario !== codProtEscolhido)) {
                    await montarEditorProtocoloInlineTrauma(false);
                    corpo.querySelector('#sec-relatorio-obrigatorio-trauma')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    alert('📋 Os campos do Relatório Obrigatório foram carregados na seção 5. Confira/responda os itens e clique novamente em Salvar!');
                    return;
                }

                const btnAssinar = modal.querySelector('#btn-enviar-gsus-trauma365');
                const btnSemAssinar = modal.querySelector('#btn-enviar-gsus-trauma-sem-assinar');
                [btnAssinar, btnSemAssinar].forEach(b => { if (b) b.disabled = true; });

                try {
                    mostrarProgressoTrauma(`⏳ 1/${totalEtapas}: Carregando contexto do atendimento no GSUS...`);
                    const ctx = await obterContextoUnicoTrauma();

                    const dadosProtMesclados = montarDadosProtMescladosComSecao1(ctx.dadosUltimoProt);
                    const temHistoricoCamposProt = Boolean(
                        (ctx.dadosUltimoProt?.campos && Object.keys(ctx.dadosUltimoProt.campos).length >= 5) ||
                        (bkpLocalProt?.campos && Object.keys(bkpLocalProt.campos).length >= 5)
                    );

                    // Se for 1º atendimento (sem histórico anterior da ficha 364/363) e o usuário deixou em "Nada mudou",
                    // puxa automaticamente a seção 5 aberta para evitar erro de campos obrigatórios vazios no GSUS!
                    if (!mudouRelatorio && !temHistoricoCamposProt && !edicaoCustomizadaProtDoc) {
                        ocultarProgressoTrauma();
                        [btnAssinar, btnSemAssinar].forEach(b => { if (b) b.disabled = false; });
                        if (radioProtSim) radioProtSim.checked = true;
                        atualizarEstiloRadiosProtTrauma();
                        await montarEditorProtocoloInlineTrauma(false);
                        corpo.querySelector('#sec-relatorio-obrigatorio-trauma')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        alert('ℹ️ Este paciente ainda não possui Relatório Obrigatório anterior registrado.\n\nOs campos da Ficha Obrigatória foram abertos na Seção 5 (já com os dados funcionais preenchidos). Responda os itens restantes e clique em Salvar novamente!');
                        return;
                    }

                    let maxCodAntes = 0;
                    if (irParaAssinatura) {
                        try {
                            const arquivosAntes = await buscarArquivosAssinadosPacienteHoje(prontLimpo, ag.data || formatarDataBR(new Date()));
                            maxCodAntes = arquivosAntes.reduce((m, x) => Math.max(m, x.codNum), 0);
                        } catch (_) {}
                    }

                    mostrarProgressoTrauma(`⏳ 1/${totalEtapas}: Salvando Evolução Clínica (4 campos) no GSUS...`);
                    const valoresEvol = {
                        queixa: ctx.camposAtuais.queixa || `Atendimento pós-ocorrência potencialmente traumática — ${r.atendimento}.`,
                        historiaMorbidaAtual: relato,
                        exameFisico: ctx.camposAtuais.exameFisico || (
                            (r.visualInquietacao || r.visualVerborragia)
                                ? `Apresenta ${[r.visualInquietacao ? 'inquietação motora' : '', r.visualVerborragia ? 'verborragia' : ''].filter(Boolean).join(' e ')}. Total de ${r.ultimoTotalSintomas} sintoma(s) rastreado(s).`
                                : `Lúcido, orientado, sem inquietação motora ou verborragia observadas. Total de ${r.ultimoTotalSintomas} sintoma(s) rastreado(s).`
                        ),
                        conduta: `${condutaTexto}. Total de sintomas: ${r.ultimoTotalSintomas}.`,
                        examesAnteriores: ctx.camposAtuais.examesAnteriores || '',
                        justificativa: ctx.camposAtuais.justificativa || '',
                        codGrupoAtendimento: ctx.camposAtuais.codGrupoAtendimento || '8'
                    };

                    await salvarEvolucaoBackgroundGSUS(ctx, valoresEvol);

                    localStorage.setItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`, codProtEscolhido === '363' ? 'dependente' : 'servidor');

                    mostrarProgressoTrauma(`⏳ 2/${totalEtapas}: Salvando Relatório Obrigatório (${codProtEscolhido}) em segundo plano...`);
                    const ajustesProt = await obterAjustesProtTrauma(ctx);
                    const { reverterDesarm, reverterPsiq } = obterEstadoReversaoPontual();

                    if (precisaDesarmamentoEtapa3) {
                        localStorage.setItem(chavePontual, serializarJsonImune({
                            desarmamento: true,
                            encaminhamentoPsiq: true
                        }));
                    } else if (reverterDesarm || reverterPsiq) {
                        localStorage.removeItem(chavePontual);
                    }

                    await preencherESalvarFormularioPersonalizadoBackground(ctx, codProtEscolhido, (doc) => {
                        aplicarCamposNoDomVirtualProtocolo(doc, dadosProtMesclados, ajustesProt);
                        if (mudouRelatorio || edicaoCustomizadaProtDoc) {
                            aplicarEdicaoCustomizadaProtNoDocTrauma(doc);
                        }
                    });

                    mostrarProgressoTrauma(`⏳ 3/${totalEtapas}: Salvando Questionário Oficial de Pós-Trauma (365)...`);
                    await preencherESalvarFormularioPersonalizadoBackground(ctx, '365', (doc) => {
                        aplicarRespostasNoDomVirtualTrauma365(doc, r, dadosProtMesclados);
                    });

                    // Caminho 1: SALVAR SEM ASSINAR
                    if (!irParaAssinatura) {
                        sessionStorage.removeItem('gsus_auto_assinar_prontuario');
                        localStorage.removeItem('gsus_auto_assinar_prontuario');
                        localStorage.removeItem('gsus_job_pos_assinatura_central');
                        sessionStorage.removeItem('gsus_modo_assinatura_oculto');

                        mostrarProgressoTrauma('✅ 3/3: Evolução, Relatório Obrigatório e Pós-Trauma (365) salvos com sucesso (sem assinar)!', 'Atualizando agenda...');

                        setTimeout(() => {
                            overlay.remove();
                            if (document.getElementById('grade-semana') && typeof renderizarAgenda === 'function') {
                                renderizarAgenda();
                            } else {
                                window.location.href = '/gsus-integrado/inicial.do?action=carregarEASPadrao';
                            }
                        }, 650);
                        return;
                    }

                    // Caminho 2: SALVAR E ASSINAR DIRETO (COM CORTINA DE ASSINATURA)
                    sessionStorage.setItem('gsus_auto_assinar_prontuario', prontLimpo);
                    localStorage.setItem('gsus_auto_assinar_prontuario', prontLimpo);
                    sessionStorage.setItem('gsus_modo_assinatura_oculto', '1');
                    localStorage.setItem('gsus_job_pos_assinatura_central', serializarJsonImune({
                        prontuario: prontLimpo,
                        nomePaciente: ag.nome,
                        dataBR: ag.data || formatarDataBR(new Date()),
                        maxCodAntes,
                        qtdDocsEsperados: 2,
                        rotulos: [],
                        timestamp: Date.now()
                    }));

                    mostrarProgressoTrauma('✅ 4/4: Tudo salvo! Iniciando Assinatura Digital...');
                    if (typeof window.gsusMostrarCortinaAssinatura === 'function') {
                        window.gsusMostrarCortinaAssinatura('Preparando assinatura digital...', 'Abrindo Relatório Obrigatório e Pós-Trauma recém-salvos...');
                    }
                    overlay.remove();
                    window.location.href = '/gsus-integrado/assinarDocumento.do?action=iniciarProcesso';

                } catch (err) {
                    ocultarProgressoTrauma();
                    [btnAssinar, btnSemAssinar].forEach(b => { if (b) b.disabled = false; });

                    if (err?.codigo === 'PERMISSAO_ACESSO_NECESSARIA') {
                        if (confirm('🔒 O GSUS exige justificativa de acesso ao prontuário deste paciente antes de salvar. Deseja abrir a tela de justificativa agora? (Seu rascunho já está salvo)')) {
                            overlay.remove();
                            irParaPesquisarProntuarioComJustificativa(prontLimpo);
                        }
                        return;
                    }

                    const msgErro = err?.message || String(err);
                    // Se o GSUS reclamou de campo obrigatório na Ficha 364/363, já abre a Seção 5 para o profissional preencher sem perder nada!
                    if (/formul[áa]rio\s*36[34]|obrigat[óo]rio|preench/i.test(msgErro) && (!mudouRelatorio || boxEditarProt.style.display === 'none')) {
                        if (radioProtSim) radioProtSim.checked = true;
                        atualizarEstiloRadiosProtTrauma();
                        await montarEditorProtocoloInlineTrauma(false);
                        corpo.querySelector('#sec-relatorio-obrigatorio-trauma')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }

                    alert(`❌ Erro ao salvar no GSUS (seus dados preenchidos foram preservados nesta tela):\n\n${msgErro}`);
                }
            };

            modal.querySelector('#btn-enviar-gsus-trauma-sem-assinar').onclick = () => executarSalvamentoTraumaGSUS(false);
            modal.querySelector('#btn-enviar-gsus-trauma365').onclick = () => executarSalvamentoTraumaGSUS(true);

            // Impressão / PDF estruturado do Questionário de Pós-Trauma
            modal.querySelector('#btn-imprimir-trauma').onclick = () => {
                const r = coletarRespostas();
                localStorage.setItem(chaveRascunho, serializarJsonImune(r));
                const w = window.open('', '_blank', 'width=900,height=750');
                if (!w) {
                    alert('Pop-up bloqueado pelo navegador. Permita pop-ups para gerar o PDF.');
                    return;
                }

                const escapar = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                const profAtual = detectarUsuarioLogadoTopo() || 'PROFISSIONAL RESPONSÁVEL';
                const condutaResumo = modal.querySelector('#conduta-automatica-trauma')?.innerText.trim() || '';

                const sintHtml = DADOS_QUESTIONARIO_TRAUMA.categoriasSintomas.map(cat => {
                    const lista = r.sintomas[cat.id] || [];
                    return `<div style="margin-bottom:6px;"><b>${escapar(cat.titulo)} (${lista.length}):</b> ${lista.length ? escapar(lista.join('; ')) : 'Nenhum sintoma marcado.'}</div>`;
                }).join('');

                w.document.write(`
                    <html><head><title>Pós-Trauma (365) - ${escapar(ag.nome)}</title>
                    <style>
                        @page { size: A4; margin: 1.6cm; }
                        body { font-family: Arial, sans-serif; color: #1e293b; font-size: 12px; line-height: 1.45; margin: 0; padding: 16px; }
                        h2 { margin: 0 0 4px 0; color: #0f3d6e; font-size: 15px; text-align: center; }
                        .sub { text-align: center; font-size: 11px; color: #475569; margin-bottom: 14px; border-bottom: 2px solid #0f3d6e; padding-bottom: 8px; }
                        .sec { margin-bottom: 12px; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; }
                        .sec-tit { font-weight: bold; color: #0f3d6e; margin-bottom: 5px; font-size: 12.5px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; }
                    </style></head><body>
                        <h2>PROGRAMA DE ATENÇÃO PÓS-OCORRÊNCIA POTENCIALMENTE TRAUMÁTICA (FORM 365)</h2>
                        <div class="sub">
                            <b>Paciente:</b> ${escapar(ag.nome)} &nbsp;•&nbsp; <b>Prontuário:</b> ${escapar(ag.prontuario)} &nbsp;•&nbsp; <b>Data:</b> ${escapar(ag.data || formatarDataBR(new Date()))}
                        </div>

                        <div class="sec">
                            <div class="sec-tit">1. Identificação Funcional e Etapa</div>
                            <div><b>Corporação:</b> ${escapar(r.tipoUsuario)} &nbsp;•&nbsp; <b>Posto/Cargo:</b> ${escapar(r.posto || '—')} &nbsp;•&nbsp; <b>Unidade:</b> ${escapar(r.unidade || '—')}</div>
                            <div><b>Tempo de Serviço:</b> ${escapar(r.tempoServico || '—')} &nbsp;•&nbsp; <b>Idade:</b> ${escapar(r.idade || '—')} &nbsp;•&nbsp; <b>Condição:</b> ${escapar(r.condicaoFuncional)} (${escapar(r.atividade)})</div>
                            <div><b>Etapa:</b> ${escapar(r.atendimento)}</div>
                        </div>

                        <div class="sec">
                            <div class="sec-tit">2. Quadros Sintomáticos (Total: ${r.ultimoTotalSintomas})</div>
                            ${sintHtml}
                            ${r.outrosSintomas ? `<div><b>Outros sintomas:</b> ${escapar(r.outrosSintomas)}</div>` : ''}
                            <div><b>Avaliação Visual/Auditiva:</b> Inquietação motora: ${r.visualInquietacao ? 'Sim' : 'Não'} • Verborragia: ${r.visualVerborragia ? 'Sim' : 'Não'}</div>
                        </div>

                        <div class="sec">
                            <div class="sec-tit">3. Relato e Dados da Ocorrência</div>
                            <div style="white-space:pre-wrap; margin-bottom:6px;">${escapar(r.relatoOcorrencia || '—')}</div>
                            <div><b>Reincidência:</b> ${escapar(r.reincidencia)} &nbsp;•&nbsp; <b>Exposição:</b> ${escapar(r.exposicao)}</div>
                            <div><b>Percepção de Risco:</b> ${r.riscos.length ? escapar(r.riscos.join('; ')) : 'Nenhum marcado'}</div>
                        </div>

                        <div class="sec">
                            <div class="sec-tit">4. Conduta / Reagendamento</div>
                            <div><b>Orientação:</b> ${escapar(condutaResumo)}</div>
                            <div><b>Retorno Etapa 2 (15–20d):</b> ${escapar(r.reagendarEtapa2)} &nbsp;•&nbsp; <b>Retorno Etapa 3 (30–40d):</b> ${escapar(r.reagendarEtapa3)}</div>
                        </div>

                        <div style="margin-top:26px; text-align:center; font-size:11.5px;">
                            <b>${escapar(profAtual)}</b><br>PRUMOS — CAP Jardim Social
                        </div>
                        <script>window.onload = () => { window.print(); };<\/script>
                    </body></html>
                `);
                w.document.close();
            };
        }


        //PARTE 3 COPIAR COLAR//

        // =========================================================================
        // MOTOR UNIFICADO DE VÍNCULO FUNCIONAL (CACHE + FICHAS GSUS + PORTAL PR)
        // =========================================================================
        function detectarOrgaoCachePaciente_(prontuario) {
            const prontLimpo = String(prontuario || '').replace(/\D/g, '');
            if (!prontLimpo) return 'Não identificado';

            const tipoProt = localStorage.getItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`);

            let vinc = null;
            let adm = null;
            let bkp = null;
            try { vinc = JSON.parse(localStorage.getItem(`gsus_vinculo_servidor_${prontLimpo}`) || 'null'); } catch (_) {}
            try { adm = JSON.parse(localStorage.getItem(`gsus_admissao_servidor_${prontLimpo}`) || 'null'); } catch (_) {}
            try { bkp = JSON.parse(localStorage.getItem(`gsus_backup_campos_prot_${prontLimpo}`) || 'null'); } catch (_) {}

            const cBkp = (bkp && bkp.campos) ? bkp.campos : {};
            const tipoUsuarioBkp = normalizarTexto(cBkp['tipo de usuario']?.valor || '');
            const instTitularBkp = cBkp['instituicao do titular do dependente']?.valor || '';
            const grauDepBkp = cBkp['grau de dependencia']?.valor || '';
            const cargoBkp = cBkp['posto / graduacao / cargo']?.valor || '';
            const unidadeBkp = cBkp['unidade']?.valor || '';

            let ehDependente = false;
            if (vinc && typeof vinc.dependente === 'boolean') {
                ehDependente = vinc.dependente;
            } else if (tipoProt === 'dependente' || tipoProt === '358' || tipoProt === '363') {
                ehDependente = true;
            } else if (tipoProt === 'servidor' || tipoProt === '357' || tipoProt === '364') {
                ehDependente = false;
            } else if (adm && (adm.forca || adm.cargo || adm.dataInicio)) {
                ehDependente = false;
            } else if (
                bkp?.isDependente === true ||
                tipoUsuarioBkp.includes('dependente') ||
                Boolean(instTitularBkp && instTitularBkp !== '-') ||
                Boolean(grauDepBkp && grauDepBkp !== '-')
            ) {
                ehDependente = true;
            }

            const partesFuncionais = [
                vinc?.forca || '',
                vinc?.instituicaoTitular || '',
                vinc?.cargo || '',
                vinc?.unidade || '',
                adm?.forca || '',
                adm?.cargo || '',
                adm?.quadro || '',
                instTitularBkp,
                cBkp['tipo de usuario']?.valor || '',
                cargoBkp,
                unidadeBkp,
                localStorage.getItem(`gsus_dados_servidor_${prontLimpo}`) || '',
                localStorage.getItem(`gsus_info_policial_${prontLimpo}`) || '',
                localStorage.getItem(`gsus_cache_orgao_${prontLimpo}`) || ''
            ].join(' ');

            const norm = normalizarTexto(partesFuncionais);

            let forca = '';
            if (/bombeiro|qobm|qpbm|cbmpr|bmpr|\bbm\b/.test(norm)) forca = 'Corpo de Bombeiros (CBMPR)';
            else if (/policia[l]?\s+militar|pmpr|qopm|qppm|\bpm\b/.test(norm)) forca = 'Polícia Militar (PMPR)';
            else if (/policia[l]?\s+civil|pcpr|qppc|delegad|papiloscop|investigador|escriv|\bpc\b/.test(norm)) forca = 'Polícia Civil (PCPR)';
            else if (/penal|depard|deppen|qppp|agente\s+penitenci|\bpp\b/.test(norm)) forca = 'Polícia Penal (DEPPEN)';
            else if (/cientifica|pci|qppo|perito|iml|\bpcp\b/.test(norm)) forca = 'Polícia Científica (PCP)';
            else if (/qppe|quadro\s+geral|poder\s+executivo|agente\s+profissional|agente\s+de\s+execucao|agente\s+de\s+apoio/.test(norm)) forca = 'Poder Executivo (QPPE)';
            else if (/sesp|outros\s+orgaos/.test(norm)) forca = 'Outros Órgãos / Servidores';

            if (ehDependente) {
                return forca && forca !== 'Outros Órgãos / Servidores'
                    ? `Dependente — ${forca}`
                    : (forca === 'Outros Órgãos / Servidores' ? 'Dependente — Outros Órgãos' : 'Dependente (Órgão não informado)');
            }

            if (forca) return forca;
            return (tipoProt === 'servidor' || tipoProt === '364' || tipoProt === '357')
                ? 'Servidor (Órgão não cacheado)'
                : 'Sem vínculo consultado';
        }

        const comTimeout_ = (promessa, ms = 15000, valorTimeout = null) => {
            let timerId = null;
            const timeoutProm = new Promise((resolve) => {
                timerId = setTimeout(() => resolve(valorTimeout), ms);
            });
            return Promise.race([
                Promise.resolve(promessa).finally(() => { if (timerId) clearTimeout(timerId); }),
                timeoutProm
            ]);
        };

        const aguardarMs_ = (ms) => new Promise((r) => setTimeout(r, ms));

        let filaLockGsusDocs_ = Promise.resolve();
        const executarComLockGsusDocs_ = (fn) => {
            const proxima = filaLockGsusDocs_.then(() => fn(), () => fn());
            filaLockGsusDocs_ = proxima.catch(() => {});
            return proxima;
        };

        const mapearForcaTexto_ = (texto) => {
            const n = normalizarTexto(texto);
            if (!n) return '';
            if (/bombeiro|qobm|qpbm|cbmpr|bmpr|\bbm\b/.test(n)) return 'Corpo de Bombeiros (CBMPR)';
            if (/policia[l]?\s+militar|pmpr|qopm|qppm|\bpm\b/.test(n)) return 'Polícia Militar (PMPR)';
            if (/policia[l]?\s+civil|pcpr|qppc|delegad|papiloscop|investigador|escriv|\bpc\b/.test(n)) return 'Polícia Civil (PCPR)';
            if (/penal|depard|deppen|qppp|agente\s+penitenci|\bpp\b/.test(n)) return 'Polícia Penal (DEPPEN)';
            if (/cientifica|pci|qppo|perito|iml|\bpcp\b|instituto\s+de\s+criminalistica/.test(n)) return 'Polícia Científica (PCP)';
            if (/qppe|quadro\s+geral|poder\s+executivo|agente\s+profissional|agente\s+de\s+execucao|agente\s+de\s+apoio/.test(n)) return 'Poder Executivo (QPPE)';
            if (/sesp|outros\s+orgaos/.test(n)) return 'Outros Órgãos / Servidores';
            return '';
        };

        const extrairVinculoDeTextoPdf_ = (textoPdf) => {
            const brutoPdf = String(textoPdf || '');
            if (!brutoPdf.trim()) return null;

            const tudoNorm = normalizarTexto(brutoPdf);
            const idxIni = brutoPdf.indexOf('DADOS DO PROTOCOLO DE ATENDIMENTO');
            let bloco = idxIni >= 0 ? brutoPdf.slice(idxIni + 33) : brutoPdf;
            const idxFim = bloco.search(/(?:^|\n|\s)(?:Procedimento:|Gerado por:|Assinado eletronicamente)/i);
            if (idxFim >= 0) bloco = bloco.slice(0, idxFim);

            const limpo = bloco.replace(/\s+/g, ' ').trim();

            const capturarCampo = (rotuloRegex) => {
                const rx = new RegExp(
                    `${rotuloRegex}\\s*[:?]\\s*([^;\\n]+?)(?=;|\\s+(?:Tipo de Usu[áa]rio|Grau de Depend[êe]ncia|Institui[çc][ãa]o do Titular|For[çc]a|[ÓO]rg[ãa]o|Posto|Unidade|Tempo de Servi[çc]o|Idade|Condi[çc][ãa]o Funcional|Tipo de Trabalho|Tipo de Procura|Encaminhamento|Of[íi]cio|Filhos|Fihos|Forma|Atendimento|Modalidade|Procedimento:|Gerado por:|Assinado eletronicamente)|$)`,
                    'i'
                );
                const m = limpo.match(rx);
                return m && m[1] ? m[1].replace(/\s*-\s*Texto comp\.?:.*$/i, '').trim() : '';
            };

            const tipoUsuario = capturarCampo('Tipo de Usu[áa]rio');
            const grauDep = capturarCampo('Grau de Depend[êe]ncia');
            const instTitular =
                capturarCampo('Institui[çc][ãa]o do Titular(?: do Dependente)?') ||
                capturarCampo('(?:For[çc]a|[ÓO]rg[ãa]o|Corpora[çc][ãa]o) do Titular');
            const cargoPosto = capturarCampo('Posto\\s*\\/\\s*Gradua[çc][ãa]o\\s*\\/\\s*Cargo');
            const unidade = capturarCampo('Unidade');
            const condFuncional = capturarCampo('Condi[çc][ãa]o Funcional');
            const tempoServ = capturarCampo('Tempo de Servi[çc]o\\s*\\(Em anos\\)').replace(/\D/g, '');

            const ehDependente =
                tudoNorm.includes('ficha de atendimento obrigatoria - dependente') ||
                normalizarTexto(tipoUsuario).includes('dependente') ||
                Boolean(grauDep && grauDep !== '-' && !/nao informado/i.test(normalizarTexto(grauDep))) ||
                Boolean(instTitular && instTitular !== '-' && !/nao informado/i.test(normalizarTexto(instTitular)));

            if (ehDependente) {
                const forcaTitular = mapearForcaTexto_(`${instTitular} ${limpo}`);
                return {
                    dependente: true,
                    forca: forcaTitular,
                    grauDependencia: grauDep,
                    instituicaoTitular: instTitular || forcaTitular
                };
            }

            const forcaServ = mapearForcaTexto_(`${tipoUsuario} ${cargoPosto} ${unidade}`);
            const temCargoValido = Boolean(cargoPosto && cargoPosto !== '-' && !/nao informado/i.test(normalizarTexto(cargoPosto)));
            const ehFichaServidor = tudoNorm.includes('ficha de atendimento obrigatoria - servidor');

            if (forcaServ || temCargoValido || ehFichaServidor) {
                return {
                    dependente: false,
                    forca: forcaServ || 'Outros Órgãos / Servidores',
                    cargo: temCargoValido ? cargoPosto : '',
                    unidade: unidade !== '-' ? unidade : '',
                    ehAposentado: /aposentad|inativ|reformad|reserva/i.test(normalizarTexto(condFuncional)),
                    anos: tempoServ
                };
            }

            return null;
        };

        const lerTextoPdfArrayBuffer_ = async (arrayBuffer) => {
            if (typeof pdfjsLib === 'undefined' || !arrayBuffer) return '';
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            let texto = '';
            for (let p = 1; p <= pdf.numPages; p++) {
                const page = await pdf.getPage(p);
                const content = await page.getTextContent();
                content.items.forEach(item => {
                    if (texto && !texto.endsWith(' ')) texto += ' ';
                    texto += item.str;
                });
                texto += '\n';
            }
            return texto;
        };

const consultarFichaObrigatoriaGSUS_ = async (pront, nomePac = '', modoPreferencia = 'qualquer', pularInitSessao = false) => {
            const prontLimpo = String(pront || '').replace(/\D/g, '');
            if (!prontLimpo) return null;

            let fallbackParcial = null;
            let bloqueadoPorPermissao = false;

            try {
                const bkp = JSON.parse(localStorage.getItem(`gsus_backup_campos_prot_${prontLimpo}`) || 'null');
                if (bkp && bkp.campos && Object.keys(bkp.campos).length > 0) {
                    const c = bkp.campos;
                    const ehDepBkp =
                        bkp.isDependente === true ||
                        (bkp.isDependente !== false && Boolean(c['instituicao do titular do dependente']?.valor || c['grau de dependencia']?.valor));

                    if (ehDepBkp) {
                        const inst = c['instituicao do titular do dependente']?.valor || '';
                        const forcaTit = mapearForcaTexto_(inst);
                        if (forcaTit || bkp.isDependente) {
                            return {
                                dependente: true,
                                forca: forcaTit,
                                grauDependencia: c['grau de dependencia']?.valor || '',
                                instituicaoTitular: inst || forcaTit
                            };
                        }
                    } else {
                        const textoServ = [
                            c['tipo de usuario']?.valor || '',
                            c['posto / graduacao / cargo']?.valor || '',
                            c['unidade']?.valor || ''
                        ].join(' ');
                        const forcaServ = mapearForcaTexto_(textoServ);
                        if (forcaServ || c['posto / graduacao / cargo']?.valor) {
                            fallbackParcial = {
                                dependente: false,
                                forca: forcaServ || 'Outros Órgãos / Servidores',
                                cargo: c['posto / graduacao / cargo']?.valor || '',
                                anos: c['tempo de servico (em anos)']?.valor || ''
                            };
                        }
                    }
                }
            } catch (_) {}

            // 1ª Fonte: Histórico do Prontuário no CAP (lê fichas preenchidas por qualquer profissional da unidade)
            if (typeof resolverContextoProntuarioPaciente === 'function') {
                try {
                    const ctxPront = await resolverContextoProntuarioPaciente({ prontuario: prontLimpo, nome: nomePac });
                    const formPesq = new URLSearchParams();
                    formPesq.append('tipoAdmissao', '1');
                    formPesq.append('codProcedimento', '');
                    formPesq.append('idProfissional', '');
                    formPesq.append('especialidadeProfissionalSaude', '');
                    formPesq.append('codCbo', '');
                    formPesq.append('codEas', '');
                    formPesq.append('codCid', '');
                    formPesq.append('dataInicial', '');
                    formPesq.append('dataFinal', '');

                    const respLista = await fetch(`/gsus-integrado/pesquisarProntuario.do?action=pesquisar&pesquisarProntuarioModal=${ctxPront.dtoParams}`, {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                        body: formPesq.toString()
                    });
                    const htmlLista = await respLista.text();

                    if (typeof htmlExigePermissaoAcessoProntuario === 'function' && htmlExigePermissaoAcessoProntuario(htmlLista)) {
                        bloqueadoPorPermissao = true;
                    } else {
                        const docLista = new DOMParser().parseFromString(htmlLista, 'text/html');
                        const cards = Array.from(docLista.querySelectorAll('.card_atendimento')).slice(0, 10);

                        for (const card of cards) {
                            let htmlCard = card.querySelector('.card_body')?.innerHTML || '';
                            if (!htmlCard.includes('emitirArquivoInfrassaude')) {
                                const onMouseDown = card.querySelector('.card_header')?.getAttribute('onmousedown') || '';
                                const mArgs = onMouseDown.match(/listarConteudoPesquisaProntuario\('([^']*)',\s*'([^']*)',\s*'([^']*)'/);
                                if (mArgs) {
                                    const rItem = await fetch(
                                        `/gsus-integrado/pesquisarProntuario.do?action=listarConteudo&codAgendamentoPesquisaProntuario=${mArgs[1]}&codProntoAtendimentoPesquisaProntuario=${mArgs[2]}&codInternacaoPesquisaProntuario=${mArgs[3]}${ctxPront.dtoParams}`,
                                        {
                                            method: 'POST',
                                            credentials: 'include',
                                            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                                            body: 'tipoAdmissao=1'
                                        }
                                    );
                                    htmlCard = await rItem.text();
                                }
                            }

                            const docCard = new DOMParser().parseFromString(htmlCard, 'text/html');
                            const linksCandidatos = Array.from(docCard.querySelectorAll('a[href*="emitirArquivoInfrassaude"]'))
                                .filter(a => {
                                    const t = normalizarTexto((a.textContent || '') + ' ' + (a.getAttribute('title') || ''));
                                    return t.includes('relatorio especializado') || t.includes('ficha de atendimento obrigatoria');
                                })
                                .sort((a, b) => {
                                    const ta = normalizarTexto((a.textContent || '') + ' ' + (a.getAttribute('title') || ''));
                                    const tb = normalizarTexto((b.textContent || '') + ' ' + (b.getAttribute('title') || ''));
                                    return (tb.includes('dependente') ? 1 : 0) - (ta.includes('dependente') ? 1 : 0);
                                });

                            for (const linkPdf of linksCandidatos) {
                                const mCod = (linkPdf.getAttribute('href') || '').match(/emitirArquivoInfrassaude\('(\d+)'\)/);
                                if (!mCod) continue;

                                const rPdf = await fetch(`/gsus-integrado/utilInfrasaude.do?action=emitirGerarArquivo&codArquivo=${mCod[1]}`, { credentials: 'include' });
                                if (!rPdf.ok) continue;

                                const textoPdf = await lerTextoPdfArrayBuffer_(await rPdf.arrayBuffer());
                                const vinculoPdf = extrairVinculoDeTextoPdf_(textoPdf);
                                if (!vinculoPdf) continue;

                                if (modoPreferencia === 'dependente' && !vinculoPdf.dependente) {
                                    if (!fallbackParcial) fallbackParcial = vinculoPdf;
                                    continue;
                                }
                                if (modoPreferencia === 'servidor' && vinculoPdf.dependente) {
                                    if (!fallbackParcial) fallbackParcial = vinculoPdf;
                                    continue;
                                }

                                if (vinculoPdf.forca) return vinculoPdf;
                                if (!fallbackParcial) fallbackParcial = vinculoPdf;
                            }
                        }
                    }
                } catch (errPront) {
                    if (errPront?.codigo === 'PERMISSAO_ACESSO_NECESSARIA') {
                        bloqueadoPorPermissao = true;
                    }
                }
            }

            // 2ª Fonte: Documentos na fila de Assinatura Digital (últimos 365 dias)
            const resAssinatura = await executarComLockGsusDocs_(async () => {
                const hojeBR = formatarDataBR(new Date());
                const umAnoAtrasBR = formatarDataBR(adicionarDias(new Date(), -365));

                if (!pularInitSessao) {
                    await fetch('/gsus-integrado/assinarDocumento.do?action=iniciarProcesso', { credentials: 'include' }).catch(() => {});
                }

                const pesquisarSituacaoGsus = async (situacao) => {
                    const fd = new URLSearchParams();
                    fd.append('codEasAssinatura', CONFIG.codEasUsuario);
                    fd.append('ordenacao', 'codArquivo');
                    fd.append('ordenacaoInversa', 'true');
                    fd.append('indice', '1');
                    fd.append('totalRegistros', '');
                    fd.append('codPaciente', prontLimpo);
                    fd.append('nomePaciente', '');
                    fd.append('idProfissionalSaudeAssinatura', '');
                    fd.append('codArquivoSubtipoDocumento', '');
                    fd.append('situacaoAssinatura', situacao);
                    fd.append('dataRegistroInicial', umAnoAtrasBR);
                    fd.append('dataRegistroFinal', hojeBR);

                    const resp = await fetch('/gsus-integrado/assinarDocumento.do?action=pesquisar', {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                        body: fd.toString()
                    });
                    if (!resp.ok) return null;
                    const html = await resp.text();
                    return new DOMParser().parseFromString(html, 'text/html');
                };

                for (const situacao of ['assinadoCompleto', 'pendenteAssinatura']) {
                    try {
                        let doc = await pesquisarSituacaoGsus(situacao);
                        if (!doc || (!doc.querySelector('#list_tabela') && !doc.querySelector('form[name="assinarDocumentoForm"]'))) {
                            await fetch('/gsus-integrado/assinarDocumento.do?action=iniciarProcesso', { credentials: 'include' }).catch(() => {});
                            await aguardarMs_(150);
                            doc = await pesquisarSituacaoGsus(situacao);
                        }
                        if (!doc) continue;

                        const linhas = Array.from(doc.querySelectorAll('#list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao'));

                        for (const tr of linhas) {
                            const subtipo = normalizarTexto(tr.querySelector('[id$="_descArquivoSubtipoDocumento"]')?.textContent || '');
                            if (!subtipo.includes('relatorio especializado') && !subtipo.includes('ficha de atendimento')) continue;

                            const href = tr.querySelector('a[href*="emitirArquivo"]')?.getAttribute('href') || '';
                            const mCodAcesso = href.match(/emitirArquivo\(\s*'([^']+)'\s*\)/);
                            if (!mCodAcesso) continue;

                            const rPdf = await fetch(`/gsus-integrado/utilInfrasaude.do?action=emitirGerarArquivo&codigoAcessoArquivo=${encodeURIComponent(mCodAcesso[1])}`, { credentials: 'include' });
                            if (!rPdf.ok) continue;

                            const textoPdf = await lerTextoPdfArrayBuffer_(await rPdf.arrayBuffer());
                            const vinculoPdf = extrairVinculoDeTextoPdf_(textoPdf);
                            if (!vinculoPdf) continue;

                            if (modoPreferencia === 'dependente' && !vinculoPdf.dependente) {
                                if (!fallbackParcial) fallbackParcial = vinculoPdf;
                                continue;
                            }
                            if (modoPreferencia === 'servidor' && vinculoPdf.dependente) {
                                if (!fallbackParcial) fallbackParcial = vinculoPdf;
                                continue;
                            }

                            if (vinculoPdf.forca) {
                                await aguardarMs_(120);
                                return vinculoPdf;
                            }
                            if (!fallbackParcial) fallbackParcial = vinculoPdf;
                        }
                        await aguardarMs_(120);
                    } catch (_) {}
                }
                return null;
            });

            if (resAssinatura) return resAssinatura;
            if (fallbackParcial) return fallbackParcial;
            if (bloqueadoPorPermissao) return { precisaAutorizacao: true };
            return null;
        };

        const temValorAnos_ = (v) => v !== undefined && v !== null && String(v).trim() !== '';

        const investigarVinculoCompletoPaciente_ = async (pront, nome, forcarPortal = false, onEtapa = null, pularInitSessao = false) => {
            const prontLimpo = String(pront || '').replace(/\D/g, '');
            if (!prontLimpo) return null;

            const fnResolverLocal =
                (typeof resolverTempoServicoServidor === 'function' && resolverTempoServicoServidor) ||
                (typeof window.resolverTempoServicoServidor === 'function' && window.resolverTempoServicoServidor) ||
                null;

            if (typeof onEtapa === 'function') onEtapa('⏳ 1/2: Lendo Ficha Obrigatória no GSUS...');
            const resFicha = await comTimeout_(
                consultarFichaObrigatoriaGSUS_(prontLimpo, nome, 'qualquer', pularInitSessao),
                16000,
                null
            );

            if (resFicha?.dependente) {
                return resFicha;
            }

            if (typeof onEtapa === 'function') onEtapa('⏳ 2/2: Consultando Portal da Transparência PR...');
            const resPortal = fnResolverLocal
                ? await comTimeout_(fnResolverLocal(prontLimpo, nome, forcarPortal, false), 18000, null)
                : null;

            const anosFinal = temValorAnos_(resPortal?.anos)
                ? resPortal.anos
                : (temValorAnos_(resFicha?.anos) ? resFicha.anos : '');

            if (resPortal && (resPortal.forca || resPortal.cargo || temValorAnos_(resPortal.anos))) {
                return {
                    dependente: false,
                    forca: resPortal.forca || resFicha?.forca || '',
                    cargo: resPortal.cargo || resFicha?.cargo || '',
                    unidade: resFicha?.unidade || '',
                    ehAposentado: Boolean(resPortal.ehAposentado || resFicha?.ehAposentado),
                    anos: anosFinal,
                    fonte: 'portal_transparencia'
                };
            }

            if (resFicha && !resFicha.precisaAutorizacao && (resFicha.forca || resFicha.cargo)) {
                return {
                    ...resFicha,
                    dependente: false,
                    anos: anosFinal
                };
            }

            if (resFicha?.precisaAutorizacao) {
                return { precisaAutorizacao: true };
            }

            return resPortal || null;
        };

        const salvarResultadoIdentificacao_ = (pront, res) => {
            const prontLimpo = String(pront || '').replace(/\D/g, '');
            if (!prontLimpo || !res || res.precisaAutorizacao) return false;
            if (res.dependente) {
                localStorage.removeItem(`gsus_admissao_servidor_${prontLimpo}`);
                localStorage.setItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`, 'dependente');
                localStorage.setItem(
                    `gsus_vinculo_servidor_${prontLimpo}`,
                    JSON.stringify({
                        dependente: true,
                        forca: res.forca || '',
                        grauDependencia: res.grauDependencia || '',
                        instituicaoTitular: res.instituicaoTitular || '',
                        fonte: 'ficha_obrigatoria_pdf'
                    })
                );
                return Boolean(res.forca || res.instituicaoTitular);
            }
            if (res.forca || res.cargo) {
                localStorage.setItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`, 'servidor');
                localStorage.setItem(
                    `gsus_vinculo_servidor_${prontLimpo}`,
                    JSON.stringify({
                        dependente: false,
                        forca: res.forca || '',
                        cargo: res.cargo || '',
                        unidade: res.unidade || '',
                        ehAposentado: Boolean(res.ehAposentado),
                        anos: temValorAnos_(res.anos) ? res.anos : '',
                        fonte: res.fonte || 'portal_ou_ficha'
                    })
                );
                return true;
            }
            return false;
        };

        const aplicarClassificacaoManualOrgao_ = (pront, codigoEscolha) => {
            const prontLimpo = String(pront || '').replace(/\D/g, '');
            if (!prontLimpo || !codigoEscolha) return;

            const mapasManuais = {
                'SERV_PMPR':   { dep: false, forca: 'Polícia Militar (PMPR)' },
                'DEP_PMPR':    { dep: true,  forca: 'Polícia Militar (PMPR)' },
                'SERV_PCPR':   { dep: false, forca: 'Polícia Civil (PCPR)' },
                'DEP_PCPR':    { dep: true,  forca: 'Polícia Civil (PCPR)' },
                'SERV_CBMPR':  { dep: false, forca: 'Corpo de Bombeiros (CBMPR)' },
                'DEP_CBMPR':   { dep: true,  forca: 'Corpo de Bombeiros (CBMPR)' },
                'SERV_DEPPEN': { dep: false, forca: 'Polícia Penal (DEPPEN)' },
                'DEP_DEPPEN':  { dep: true,  forca: 'Polícia Penal (DEPPEN)' },
                'SERV_PCP':    { dep: false, forca: 'Polícia Científica (PCP)' },
                'DEP_PCP':     { dep: true,  forca: 'Polícia Científica (PCP)' },
                'SERV_QPPE':   { dep: false, forca: 'Poder Executivo (QPPE)' },
                'DEP_QPPE':    { dep: true,  forca: 'Poder Executivo (QPPE)' },
                'SERV_OUTROS': { dep: false, forca: 'Outros Órgãos / Servidores' },
                'DEP_OUTROS':  { dep: true,  forca: 'Outros Órgãos / Servidores' }
            };

            const cfg = mapasManuais[codigoEscolha];
            if (!cfg) return;

            if (cfg.dep) {
                localStorage.setItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`, 'dependente');
                localStorage.setItem(
                    `gsus_vinculo_servidor_${prontLimpo}`,
                    JSON.stringify({
                        dependente: true,
                        forca: cfg.forca,
                        instituicaoTitular: cfg.forca,
                        fonte: 'ajuste_manual_painel'
                    })
                );
            } else {
                localStorage.setItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`, 'servidor');
                localStorage.setItem(
                    `gsus_vinculo_servidor_${prontLimpo}`,
                    JSON.stringify({
                        forca: cfg.forca,
                        fonte: 'ajuste_manual_painel'
                    })
                );
            }
        };

        // =========================================================================
        // CENTRAL DE EVOLUÇÃO RÁPIDA (HEADLESS + RELATÓRIO + ASSINATURA + DOWNLOAD)
        // =========================================================================
        async function obterContextoAtendimentoParaEvolucao(ag) {
            const codAgendamento = String(ag.codAgendamento || '').trim();
            const prontLimpo = String(ag.prontuario || '').replace(/\D/g, '');
            if (!codAgendamento) throw new Error('Código do agendamento não encontrado.');

            // 1. Se ainda não tem presença confirmada, registra a admissão em segundo plano
            if (!isPresencaConfirmada(ag)) {
                await fetch('/gsus-integrado/registrarAdmissaoAmbulatorial.do?action=iniciarProcesso');
                const fdPesqAdm = new URLSearchParams();
                fdPesqAdm.append('codPaciente', prontLimpo);
                fdPesqAdm.append('codEasUsuario', CONFIG.codEasUsuario);
                fdPesqAdm.append('codEasExecutante', CONFIG.codEasUsuario);
                fdPesqAdm.append('codUnidadeOrganizacional', CONFIG.codUnidadeOrg);
                fdPesqAdm.append('dataInicial', ag.data);
                fdPesqAdm.append('dataFinal', ag.data);

                const rPesqAdm = await fetch('/gsus-integrado/registrarAdmissaoAmbulatorial.do?action=pesquisar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                    body: fdPesqAdm.toString()
                });
                const htmlAdm = await rPesqAdm.text();
                const docAdm = new DOMParser().parseFromString(htmlAdm, 'text/html');

                const trAlvo = Array.from(docAdm.querySelectorAll('table tr')).find(tr => {
                    const txt = (tr.textContent || '').replace(/\./g, '');
                    return tr.querySelector('input[type="checkbox"]') && (txt.includes(codAgendamento) || txt.includes(prontLimpo));
                });

                if (trAlvo) {
                    const chk = trAlvo.querySelector('input[type="checkbox"]');
                    const formAdm = docAdm.querySelector('form');
                    const fdReg = new URLSearchParams();
                    if (formAdm) {
                        formAdm.querySelectorAll('input[type="hidden"]').forEach(h => {
                            if (h.name) fdReg.append(h.name, h.value);
                        });
                    }
                    if (chk && chk.name) fdReg.set(chk.name, chk.value);

                    const rTela2 = await fetch('/gsus-integrado/registrarAdmissaoAmbulatorial.do?action=carregarInterfaceConfirmarAdmissao', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                        body: fdReg.toString()
                    });
                    const htmlTela2 = await rTela2.text();
                    const docTela2 = new DOMParser().parseFromString(htmlTela2, 'text/html');
                    const formTela2 = docTela2.querySelector('form');
                    const fdConf = new URLSearchParams();
                    if (formTela2) {
                        formTela2.querySelectorAll('input[type="hidden"], select').forEach(el => {
                            if (el.name) fdConf.append(el.name, el.value);
                        });
                    }
                    await fetch('/gsus-integrado/registrarAdmissaoAmbulatorial.do?action=confirmarAdmissao', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                        body: fdConf.toString()
                    });
                }
            }

            // 2. Valida e carrega a interface do atendimento em segundo plano
            const urlValidar = `/gsus-integrado/registrarAtendimento.do?action=validarRegistrarAtendimento&codAgendamentoDTO=${codAgendamento}&tipoAtendimentoDTO=ambulatorial`;
            const respVal = await fetch(urlValidar, { method: 'POST' });
            if (respVal.status !== 200) {
                throw new Error('O GSUS não liberou o atendimento (verifique se a admissão foi concluída).');
            }

            const respAtend = await fetch(
                `/gsus-integrado/registrarAtendimento.do?action=carregarInterfaceRegistrarAtendimento&codAgendamentoDTO=${codAgendamento}&tipoAtendimentoDTO=ambulatorial&acaoDTO=atender`,
                { method: 'POST' }
            );
            const htmlAtend = await respAtend.text();
            if (htmlExigePermissaoAcessoProntuario(htmlAtend)) {
                throw criarErroPermissaoAcesso(prontLimpo);
            }

            const extrairDtoCompleto = (html) => {
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const mapa = new Map();

                doc.querySelectorAll('input[name$="DTO"], select[name$="DTO"]').forEach(el => {
                    if (el.name) mapa.set(el.name, el.value || '');
                });

                const regexVar = /var\s+([a-zA-Z0-9_]+DTO)\s*=\s*(?:['"]([^'"]*)['"]|(\d+|true|false))/g;
                let m;
                while ((m = regexVar.exec(html)) !== null) {
                    const nome = m[1];
                    const val = m[2] !== undefined ? m[2] : m[3];
                    if (nome !== 'registrarAtendimentoDTO' && (!mapa.has(nome) || !mapa.get(nome))) {
                        mapa.set(nome, val);
                    }
                }

                if (!mapa.get('codControleAtendimentoDTO')) {
                    const mCtrl = html.match(/codControleAtendimentoDTO[=:]\s*['"]?(\d+)/);
                    if (mCtrl) mapa.set('codControleAtendimentoDTO', mCtrl[1]);
                }

                if (!mapa.get('codAgendamentoDTO')) mapa.set('codAgendamentoDTO', codAgendamento);
                if (!mapa.get('codPacienteDTO')) mapa.set('codPacienteDTO', prontLimpo);
                if (!mapa.get('tipoAtendimentoDTO')) mapa.set('tipoAtendimentoDTO', 'ambulatorial');

                const qs = Array.from(mapa.entries())
                .map(([k, v]) => `&${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
                .join('');
                return { mapa, qs };
            };

            const dtoInfoAtend = extrairDtoCompleto(htmlAtend);
            const idadePac = dtoInfoAtend.mapa.get('idadePacienteDTO') || 'Não informada';
            const sexoPac = dtoInfoAtend.mapa.get('sexoPacienteDTO') || 'Não informado';
            const maePac = dtoInfoAtend.mapa.get('maePacienteDTO') || '';

            // 3. Carrega a interface de Avaliação (registrarAvaliacao.do) usando o DTO completo
            const respAval = await fetch(`/gsus-integrado/registrarAvaliacao.do?action=carregarInterfaceRegistrarAtendimento${dtoInfoAtend.qs}`);
            const htmlAval = await respAval.text();
            const docAval = new DOMParser().parseFromString(htmlAval, 'text/html');

            const dtoInfoAval = extrairDtoCompleto(htmlAval);
            const mapaFinal = new Map([...dtoInfoAtend.mapa, ...dtoInfoAval.mapa]);
            dtoInfoAtend.mapa.forEach((v, k) => {
                if (v && !mapaFinal.get(k)) mapaFinal.set(k, v);
            });
            const dtoCompletoQs = Array.from(mapaFinal.entries())
            .map(([k, v]) => `&${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
            .join('');

            const gruposOptions = Array.from(docAval.querySelectorAll('#grupoAtendimento option, select[name="codGrupoAtendimento"] option')).map(o => ({
                value: o.value,
                text: o.textContent.trim(),
                selected: o.selected
            }));

            // Identifica se o profissional logado é da Psicologia pelo DTO da sessão
            const codCboSessao = String(dtoInfoAtend.mapa.get('codCboDTO') || win.codCboDTO || '');
            const codEspSessao = String(dtoInfoAtend.mapa.get('codEspecialidadeProfissionalSaudeDTO') || win.codEspecialidadeProfissionalSaudeDTO || '');
            const isPsicologia = codCboSessao.startsWith('2515') || codEspSessao === '7';

            const valorGrupoTela = docAval.querySelector('#grupoAtendimento, select[name="codGrupoAtendimento"]')?.value || '';
            const textoGrupoTela = gruposOptions.find(o => o.value === valorGrupoTela)?.text || '';
            const isGrupoIndefinido = !valorGrupoTela || /outros|n[ãa]o especificado|selecione/i.test(textoGrupoTela);

            let grupoPadrao = valorGrupoTela;

            if (isGrupoIndefinido) {
                if (isPsicologia) {
                    const optPsico = gruposOptions.find(o => /psicologia|sa[úu]de mental/i.test(o.text)) ||
                          gruposOptions.find(o => o.value === '8');
                    grupoPadrao = optPsico ? optPsico.value : '8';
                } else {
                    // Para outros profissionais (Médico, Serviço Social, etc.), tenta casar pela descrição do CBO/especialidade
                    const descCbo = normalizarTexto(dtoInfoAtend.mapa.get('descCboDTO') || dtoInfoAtend.mapa.get('descEspecialidadeProfissionalSaudeDTO') || '');
                    const optMatch = descCbo
                    ? gruposOptions.find(o => normalizarTexto(o.text).includes(descCbo) || descCbo.includes(normalizarTexto(o.text)))
                    : null;
                    grupoPadrao = optMatch ? optMatch.value : (valorGrupoTela || '1');
                }
            }

            // Se o próprio profissional já atendeu esse paciente antes e salvou o grupo na memória, respeita o grupo salvo
            if (prontLimpo) {
                try {
                    const memGrupo = JSON.parse(localStorage.getItem(`gsus_memoria_paciente_${prontLimpo}`) || 'null');
                    if (memGrupo?.grupoAtendimento) {
                        const txtMem = gruposOptions.find(o => o.value === memGrupo.grupoAtendimento)?.text || '';
                        if (txtMem && !/outros|n[ãa]o especificado|selecione/i.test(txtMem)) {
                            grupoPadrao = memGrupo.grupoAtendimento;
                        }
                    }
                } catch (e) {}
            }

            let camposAtuais = {
                queixa: docAval.querySelector('#queixa')?.value || '',
                historiaMorbidaAtual: docAval.querySelector('#historiaMorbidaAtual')?.value || '',
                exameFisico: docAval.querySelector('#exameFisico')?.value || '',
                conduta: docAval.querySelector('#conduta')?.value || '',
                examesAnteriores: docAval.querySelector('#examesAnteriores')?.value || '',
                justificativa: docAval.querySelector('#justificativa')?.value || '',
                codGrupoAtendimento: grupoPadrao
            };

            // 4. Se os 4 campos vierem vazios, puxa do último atendimento do profissional + PDF do protocolo
            let dadosUltimoProt = null;
            try {
                const formPesq = new URLSearchParams();
                formPesq.append('tipoAdmissao', '1');
                formPesq.append('codProcedimento', '');
                formPesq.append('idProfissional', '');
                formPesq.append('especialidadeProfissionalSaude', '');
                formPesq.append('codCbo', '');
                formPesq.append('codEas', '');
                formPesq.append('codCid', '');
                formPesq.append('dataInicial', '');
                formPesq.append('dataFinal', '');

                const respLista = await fetch(`/gsus-integrado/pesquisarProntuario.do?action=pesquisar&pesquisarProntuarioModal=${dtoCompletoQs}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                    body: formPesq.toString()
                });
                const htmlLista = await respLista.text();
                const docLista = new DOMParser().parseFromString(htmlLista, 'text/html');
                const cardsPsico = Array.from(docLista.querySelectorAll('.card_atendimento'))
                .filter(c => (c.querySelector('.tag_procedimento')?.textContent || '').toUpperCase().includes('ATENDIMENTO EM PSICOLOGIA'))
                .slice(0, 6);

                for (const card of cardsPsico) {
                    let htmlCard = card.querySelector('.card_body')?.innerHTML || '';
                    if (!htmlCard.includes('pesquisa_prontuario_tabela_conteudo')) {
                        const onMouseDown = card.querySelector('.card_header')?.getAttribute('onmousedown') || '';
                        const mArgs = onMouseDown.match(/listarConteudoPesquisaProntuario\('([^']*)',\s*'([^']*)',\s*'([^']*)'/);
                        if (mArgs) {
                            const rItem = await fetch(
                                `/gsus-integrado/pesquisarProntuario.do?action=listarConteudo&codAgendamentoPesquisaProntuario=${mArgs[1]}&codProntoAtendimentoPesquisaProntuario=${mArgs[2]}&codInternacaoPesquisaProntuario=${mArgs[3]}${dtoCompletoQs}`,
                                {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                                    body: 'tipoAdmissao=1'
                                }
                            );
                            htmlCard = await rItem.text();
                        }
                    }
                    const docCard = new DOMParser().parseFromString(htmlCard, 'text/html');
                    if (!textoPertenceAoProfissionalLogado((card.innerText || '') + ' ' + (docCard.body?.innerText || ''))) continue;

                    if (!camposAtuais.queixa && !camposAtuais.historiaMorbidaAtual && !camposAtuais.conduta) {
                        docCard.querySelectorAll('.pesquisa_prontuario_tabela_conteudo tr').forEach(tr => {
                            const tipo = (tr.querySelector('.tipo')?.textContent || '').trim().toLowerCase();
                            const desc = (tr.querySelector('.descricao')?.textContent || '').trim();
                            if (!desc) return;
                            if (tipo.includes('queixa principal')) camposAtuais.queixa = desc;
                            else if (tipo.includes('história mórbida atual') || tipo.includes('historia morbida atual')) camposAtuais.historiaMorbidaAtual = desc;
                            else if (tipo.includes('exame físico') || tipo.includes('exame fisico')) camposAtuais.exameFisico = desc;
                            else if (tipo.includes('conduta')) camposAtuais.conduta = desc;
                        });
                    }

                    const linkPdf = Array.from(docCard.querySelectorAll('a[href*="emitirArquivoInfrassaude"]'))
                    .find(a => {
                        const t = normalizarTexto((a.textContent || '') + ' ' + (a.getAttribute('title') || ''));
                        return t.includes('relatorio especializado') || t.includes('ficha de atendimento obrigatoria');
                    }) || docCard.querySelector('a[href*="emitirArquivoInfrassaude"]');

                    if (linkPdf) {
                        const tituloLink = (linkPdf.getAttribute('title') || '') + ' ' + (linkPdf.textContent || '');
                        const matchCod = (linkPdf.getAttribute('href') || '').match(/emitirArquivoInfrassaude\('(\d+)'\)/);
                        if (matchCod) {
                            const pdfExtraido = await extrairDadosPdfProtocolo(matchCod[1], tituloLink);
                            if (pdfExtraido) {
                                pdfExtraido.codPaciente = prontLimpo;
                                pdfExtraido.isDependente = /dependente/i.test(tituloLink) || pdfExtraido.isDependente;
                                dadosUltimoProt = pdfExtraido;
                                sessionStorage.setItem('gsus_copia_protocolo', serializarJsonImune(pdfExtraido));
                            }
                        }
                    }
                    if (camposAtuais.queixa || dadosUltimoProt) break;
                }
            } catch (e) {}

            if (!camposAtuais.queixa && !camposAtuais.historiaMorbidaAtual && prontLimpo) {
                try {
                    const mem = JSON.parse(localStorage.getItem(`gsus_memoria_paciente_${prontLimpo}`) || 'null');
                    if (mem) {
                        camposAtuais.queixa = mem.queixa || '';
                        camposAtuais.historiaMorbidaAtual = mem.historiaMorbidaAtual || '';
                        camposAtuais.exameFisico = mem.exameFisico || '';
                        camposAtuais.conduta = mem.conduta || '';
                    }
                } catch (e) {}
            }

            if (!dadosUltimoProt && prontLimpo) {
                try {
                    const bkp = JSON.parse(localStorage.getItem(`gsus_backup_campos_prot_${prontLimpo}`) || 'null');
                    if (bkp && bkp.campos) dadosUltimoProt = bkp;
                } catch (e) {}
            }

            return {
                ag,
                prontuario: prontLimpo,
                nome: ag.nome,
                mae: maePac,
                idade: idadePac,
                sexo: sexoPac,
                codAgendamento,
                dtoParams: dtoCompletoQs,
                htmlAvaliacao: htmlAval,
                gruposOptions,
                camposAtuais,
                dadosUltimoProt
            };
        }

        async function salvarEvolucaoBackgroundGSUS(ctx, valores) {
            const dtoFinal = ctx.dtoParams.startsWith('&') ? ctx.dtoParams : `&${ctx.dtoParams}`;

            await fetch(`/gsus-integrado/registrarAtendimento.do?action=verificaExisteAtendimento${dtoFinal}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-Prototype-Version': '1.6.0.3'
                }
            });

            const fd = new URLSearchParams();
            fd.append('ocultoDiagnostico', '');
            fd.append('queixa', valores.queixa || '');
            fd.append('historiaMorbidaAtual', valores.historiaMorbidaAtual || '');
            fd.append('exameFisico', valores.exameFisico || '');
            fd.append('conduta', valores.conduta || '');
            fd.append('examesAnteriores', valores.examesAnteriores || '');
            fd.append('justificativa', valores.justificativa || '');
            fd.append('codGrupoAtendimento', valores.codGrupoAtendimento || '8');

            const urlSalvar = `/gsus-integrado/registrarAvaliacao.do?action=salvarAvaliacao${dtoFinal}`;
            const resp = await fetch(urlSalvar, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-Prototype-Version': '1.6.0.3'
                },
                body: fd.toString()
            });
            const txt = await resp.text();

            if (resp.status >= 400 || txt.includes('icon_msg_erro.png') || txt.includes('Ocorreu um erro inesperado')) {
                const docErr = new DOMParser().parseFromString(txt, 'text/html');
                const msgGsus = docErr.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || `HTTP ${resp.status}`;
                throw new Error(`Erro ao salvar evolução no GSUS: ${msgGsus}\n\nDTO usado: ${dtoFinal}`);
            }

            if (ctx.prontuario) {
                localStorage.setItem(`gsus_memoria_paciente_${ctx.prontuario}`, serializarJsonImune({
                    _dataSalvo: formatarDataBR(new Date()),
                    queixa: valores.queixa || '',
                    historiaMorbidaAtual: valores.historiaMorbidaAtual || '',
                    exameFisico: valores.exameFisico || '',
                    conduta: valores.conduta || '',
                    grupoAtendimento: valores.codGrupoAtendimento || '8'
                }));
            }
            return true;
        }

        async function preencherESalvarFormularioPersonalizadoBackground(ctx, codFormulario, preparadorDocFn) {
            const paramRet = serializarJsonImune({
                arquivoSubtipoDocumento: '0',
                tipoAtendimento: '2',
                codSituacao: '1',
                apenasEasUtilizacaoLogada: '',
                ordenacao: '',
                ordenacaoInversa: false,
                indice: '1',
                totalRegistros: ''
            });

            const urlCarregar = `/gsus-integrado/preencherFormularioPersonalizado.do?action=carregarInterfacePreencherFormulario` +
                  `&codFormularioPersonalizado=${codFormulario}&parametrosRetorno=${encodeURIComponent(paramRet)}${ctx.dtoParams}`;

            const resp = await fetch(urlCarregar);
            const html = await resp.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const form = doc.querySelector('form[name="preencherFormularioPersonalizadoForm"]');
            if (!form) {
                throw new Error(`Não foi possível carregar o formulário ${codFormulario} em segundo plano.`);
            }

            if (typeof preparadorDocFn === 'function') {
                await preparadorDocFn(doc, form);
            }

            const fd = new URLSearchParams();
            form.querySelectorAll('input, select, textarea').forEach(el => {
                if (!el.name || el.disabled) return;
                const tipo = (el.type || '').toLowerCase();
                if ((tipo === 'radio' || tipo === 'checkbox') && !el.checked) return;
                if (tipo === 'button' || tipo === 'submit' || tipo === 'reset') return;
                fd.append(el.name, el.value);
            });

            const respSalvar = await fetch(
                `/gsus-integrado/preencherFormularioPersonalizado.do?action=salvarFormularioPreenchido${ctx.dtoParams}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                    body: fd.toString()
                }
            );
            const txtSalvar = await respSalvar.text();
            if (respSalvar.status >= 400 || txtSalvar.includes('icon_msg_erro.png')) {
                const docErr = new DOMParser().parseFromString(txtSalvar, 'text/html');
                const msg = docErr.querySelector('.msg_erro, .msg_aviso')?.innerText.trim() || `Erro ao salvar formulário ${codFormulario}.`;
                throw new Error(msg);
            }
            return true;
        }

        function aplicarCamposNoDomVirtualProtocolo(doc, dadosProt, ajustesPontuais = {}) {
            const campos = { ...(dadosProt?.campos || {}) };

            if (ajustesPontuais.forcarDesarmamentoSim !== undefined) {
                campos['durante o atendimento foi necessario procedimento de desarmamento'] = {
                    valor: ajustesPontuais.forcarDesarmamentoSim ? 'Sim' : 'Não',
                    textoComp: ''
                };
            }
            if (ajustesPontuais.forcarEncaminhamentoPsiqSim !== undefined) {
                campos['o paciente foi encaminhado para ambulatorio de psiquiatria'] = {
                    valor: ajustesPontuais.forcarEncaminhamentoPsiqSim ? 'Sim' : 'Não',
                    textoComp: ''
                };
            }

            const idadeMatch = String(ajustesPontuais.idadeTexto || '').match(/^(\d+)/);
            const idadeNum = idadeMatch ? parseInt(idadeMatch[1], 10) : calcularAnosCompletosDesde(dadosProt?.dataNascimento);
            if (idadeNum !== null && !isNaN(idadeNum)) {
                campos['idade'] = { valor: idadeNum > 90 ? 'Mais de 90' : String(idadeNum), textoComp: '' };
            }
            if (ajustesPontuais.anosServico !== null && ajustesPontuais.anosServico !== undefined) {
                campos['tempo de servico (em anos)'] = { valor: String(ajustesPontuais.anosServico), textoComp: '' };
            }

            doc.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] tr').forEach(tr => {
                const tdLabel = tr.querySelector('td.form_label_left');
                if (!tdLabel) return;

                let labelNorm = normalizarTexto(tdLabel.textContent);
                if (!labelNorm || labelNorm === 'texto complementar') return;
                if (labelNorm === 'fihos') labelNorm = 'filhos';

                let item = campos[labelNorm];
                if (!item && (labelNorm === 'comportamento suicida' || labelNorm === 'qual comportamento suicida')) {
                    item = campos['comportamento suicida'] || campos['qual comportamento suicida'];
                }
                if (!item && labelNorm === 'modalidade' && campos['atendimento']) {
                    item = campos['atendimento'];
                }
                if (!item && labelNorm === 'atendimento' && tr.querySelector('input[type="radio"]')) {
                    const textosRadios = Array.from(tr.querySelectorAll('td')).map(t => normalizarTexto(t.textContent));
                    if (textosRadios.includes('presencial')) {
                        item = campos['atendimento'] || campos['forma'];
                    }
                }

                if (!item || !item.valor) return;
                const valorAlvoNorm = normalizarTexto(item.valor);

                const sel = tr.querySelector('select');
                if (sel) {
                    const opt = Array.from(sel.options).find(o => normalizarTexto(o.textContent) === valorAlvoNorm) ||
                          Array.from(sel.options).find(o => normalizarTexto(o.textContent).includes(valorAlvoNorm) && valorAlvoNorm.length > 2);
                    if (opt) sel.value = opt.value;
                }

                const radios = tr.querySelectorAll('input[type="radio"]');
                if (radios.length > 0) {
                    radios.forEach(radio => {
                        const tdRadio = radio.closest('td');
                        const tdTexto = tdRadio ? tdRadio.nextElementSibling : null;
                        const textoOpcao = tdTexto ? normalizarTexto(tdTexto.textContent) : '';
                        if (textoOpcao === valorAlvoNorm) {
                            radios.forEach(r => { r.checked = false; });
                            radio.checked = true;
                            const hdn = doc.querySelector(`input[type="hidden"][name="${radio.name}"]`);
                            if (hdn) hdn.value = radio.value;
                        }
                    });
                }

                const inpText = tr.querySelector('input[type="text"], textarea');
                if (inpText && !inpText.id.startsWith('textoComplementar')) {
                    inpText.value = item.valor;
                }

                if (item.textoComp) {
                    const proxTr = tr.nextElementSibling;
                    if (proxTr && proxTr.id && proxTr.id.startsWith('linhaTextoComplementar')) {
                        const taComp = proxTr.querySelector('textarea');
                        if (taComp) taComp.value = item.textoComp;
                    }
                }
            });
        }

        async function buscarArquivosAssinadosPacienteHoje(prontuario, dataBR) {
            const prontLimpo = String(prontuario || '').replace(/\D/g, '');
            const fd = new URLSearchParams();
            fd.append('codEasAssinatura', CONFIG.codEasUsuario);
            fd.append('ordenacao', 'codArquivo');
            fd.append('ordenacaoInversa', 'true');
            fd.append('indice', '1');
            fd.append('totalRegistros', '');
            fd.append('codPaciente', prontLimpo);
            fd.append('nomePaciente', '');
            fd.append('idProfissionalSaudeAssinatura', idProfissionalAtivo || CONFIG.idProfissional);
            fd.append('codArquivoSubtipoDocumento', '');
            fd.append('situacaoAssinatura', 'assinadoCompleto');
            fd.append('dataRegistroInicial', dataBR);
            fd.append('dataRegistroFinal', dataBR);

            const resp = await fetch('/gsus-integrado/assinarDocumento.do?action=pesquisar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: fd.toString()
            });
            const html = await resp.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');

            const lista = [];
            doc.querySelectorAll('#list_tabela tr.list_cor_sim, #list_tabela tr.list_cor_nao').forEach(tr => {
                const href = tr.querySelector('a[href*="emitirArquivo"]')?.getAttribute('href') || '';
                const mCodAcesso = href.match(/emitirArquivo\('([^']+)'\)/);
                const codArquivo = tr.querySelector('[id$="_codArquivo"]')?.textContent.trim() || '';
                const subtipo = tr.querySelector('[id$="_descArquivoSubtipoDocumento"]')?.textContent.trim() || '';
                const dataHora = tr.querySelector('[id$="_dataHoraRegistroFormatada"]')?.textContent.trim() || '';
                if (codArquivo && mCodAcesso) {
                    lista.push({
                        codArquivo,
                        codNum: parseInt(codArquivo, 10) || 0,
                        codigoAcesso: mCodAcesso[1],
                        subtipo,
                        dataHora
                    });
                }
            });
            return lista;
        }

        async function baixarPdfAssinadoSilencioso(codigoAcesso, nomeArquivoSugerido) {
            const url = `/gsus-integrado/utilInfrasaude.do?action=emitirGerarArquivo&codigoAcessoArquivo=${encodeURIComponent(codigoAcesso)}`;
            const resp = await fetch(url);
            if (!resp.ok) throw new Error('Falha ao baixar PDF assinado.');
            const blob = await resp.blob();
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = nomeArquivoSugerido;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
        }

        async function abrirCentralEvolucaoRapida(ag) {
            const existente = document.getElementById('gsus-modal-evolucao-central');
            if (existente) existente.remove();

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-evolucao-central';
            overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(15, 23, 42, 0.65);
            z-index: 100020; display: flex; align-items: center; justify-content: center;
            padding: 12px; box-sizing: border-box;
        `;

       const modal = document.createElement('div');
       modal.style.cssText = `
            background: #f8fafc; border-radius: 12px; width: 920px; max-width: 98%; max-height: 94vh;
            display: flex; flex-direction: column; overflow: hidden;
            box-shadow: 0 22px 55px rgba(0,0,0,0.42);
            font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b;
        `;

       modal.innerHTML = `
            <div style="background: linear-gradient(135deg, #0e6251 0%, #1b7a46 100%); color: #fff; padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">
                <div>
                    <div style="font-size: 16px; font-weight: 700;">⚡ Central de Evolução e Fechamento Rápido</div>
                    <div style="font-size: 12px; opacity: 0.94; margin-top: 2px;">
                        Paciente: <b class="gsus-censurar">${ag.nome}</b> • Pront: <b class="gsus-censurar">${ag.prontuario}</b> • 📅 ${ag.dataHora}
                    </div>
                </div>
                <button id="fechar-central-evol" style="border:none; background:rgba(255,255,255,0.18); color:#fff; width:32px; height:32px; border-radius:50%; font-size:16px; cursor:pointer;">✕</button>
            </div>
            <div id="corpo-central-evol" style="flex: 1; overflow-y: auto; padding: 18px 22px;">
                <div style="text-align:center; padding:55px 15px; color:#0e6251; font-size:14px;">
                    ⏳ ${isPresencaConfirmada(ag) ? 'Carregando último atendimento e dados do paciente' : 'Confirmando admissão e carregando último atendimento'} em segundo plano...
                </div>
            </div>
        `;

       overlay.appendChild(modal);
       document.body.appendChild(overlay);
       modal.querySelector('#fechar-central-evol').onclick = () => overlay.remove();

       try {
           const ctx = await obterContextoAtendimentoParaEvolucao(ag);
           const prontLimpo = ctx.prontuario;
           const chavePontual = `gsus_flags_pontuais_prot_${prontLimpo}`;
           let flagsPontuaisAntigas = null;
           try { flagsPontuaisAntigas = JSON.parse(localStorage.getItem(chavePontual) || 'null'); } catch (e) {}

           const protCampos = ctx.dadosUltimoProt?.campos || {};
           const veioDesarmamentoSim = normalizarTexto(protCampos['durante o atendimento foi necessario procedimento de desarmamento']?.valor || '') === 'sim';
           const veioEncamPsiqSim = normalizarTexto(protCampos['o paciente foi encaminhado para ambulatorio de psiquiatria']?.valor || '') === 'sim';

           const precisaReverterDesarmamento = veioDesarmamentoSim || Boolean(flagsPontuaisAntigas?.desarmamento);
           const precisaReverterEncamPsiq = veioEncamPsiqSim || Boolean(flagsPontuaisAntigas?.encaminhamentoPsiq);

           let vincCacheEvol = null;
           try {
               vincCacheEvol = JSON.parse(localStorage.getItem(`gsus_vinculo_servidor_${prontLimpo}`) || 'null');
           } catch (_) {}

           const isDependente = Boolean(ctx.dadosUltimoProt?.isDependente) ||
                 Boolean(vincCacheEvol?.dependente) ||
                 localStorage.getItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`) === 'dependente';
           const codProtPadrao = isDependente ? '363' : '364';

           if (vincCacheEvol && (!ctx.dadosUltimoProt || !ctx.dadosUltimoProt.campos || Object.keys(ctx.dadosUltimoProt.campos).length === 0)) {
               const camposPre = {};
               if (vincCacheEvol.dependente) {
                   const instTit = vincCacheEvol.forca || vincCacheEvol.instituicaoTitular || '';
                   if (instTit) camposPre['instituicao do titular do dependente'] = { valor: instTit, textoComp: '' };
                   if (vincCacheEvol.grauDependencia) camposPre['grau de dependencia'] = { valor: vincCacheEvol.grauDependencia, textoComp: '' };
               } else {
                   if (vincCacheEvol.cargo) camposPre['posto / graduacao / cargo'] = { valor: vincCacheEvol.cargo, textoComp: '' };
                   if (vincCacheEvol.unidade) camposPre['unidade'] = { valor: vincCacheEvol.unidade, textoComp: '' };
                   if (vincCacheEvol.anos !== undefined && vincCacheEvol.anos !== '') {
                       camposPre['tempo de servico (em anos)'] = { valor: String(vincCacheEvol.anos), textoComp: '' };
                   }
               }
               if (Object.keys(camposPre).length > 0) {
                   ctx.dadosUltimoProt = {
                       ...(ctx.dadosUltimoProt || {}),
                       codPaciente: prontLimpo,
                       isDependente,
                       campos: camposPre
                   };
               }
           }

           const corpo = modal.querySelector('#corpo-central-evol');
           const avisoReversaoHtml = (precisaReverterDesarmamento || precisaReverterEncamPsiq) ? `
                <div style="background:#fef9e7; border:1px solid #f1c40f; border-left:4px solid #d4ac0d; color:#7d6608; padding:9px 12px; border-radius:6px; font-size:12px; margin-bottom:12px; line-height:1.45;">
                    🔄 <b>Ajuste Automático do Próximo Atendimento:</b> No atendimento anterior, <b>${[
                        precisaReverterDesarmamento ? 'Porte de Arma (Desarmamento)' : '',
                        precisaReverterEncamPsiq ? 'Encaminhamento p/ Psiquiatria' : ''
                    ].filter(Boolean).join(' e ')}</b> estava(m) marcado(s) como <b>Sim</b>. Como era pontual, o sistema já vai reverter ambos para <b>Não</b> automaticamente ao salvar hoje!
                </div>
            ` : '';

            corpo.innerHTML = `
                ${avisoReversaoHtml}

                <!-- Barra Nuvem de Ideias IA -->
                <div style="background:#f0fdf4; border:1px solid #86efac; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <span style="font-size:12.5px; font-weight:700; color:#15803d;">☁️ Nuvem de Ideias Clínicas (IA — Últimas ${CONFIG.maxSessoesIA} sessões)</span>
                        <div style="display:flex; gap:6px;">
                            <button type="button" id="btn-central-abrir-trauma" style="padding:5px 11px; background:#0f3d6e; color:#fff; border:none; border-radius:5px; cursor:pointer; font-weight:bold; font-size:11.5px;">
                                🛡️ Protocolo Trauma (365)
                            </button>
                            <button type="button" id="btn-central-nuvem-ia" style="padding:5px 11px; background:#15803d; color:#fff; border:none; border-radius:5px; cursor:pointer; font-weight:bold; font-size:11.5px;">
                                ✨ Gerar Sugestões
                            </button>
                        </div>
                    </div>
                    <div id="painel-central-nuvem-ia" style="display:none; margin-top:10px; border-top:1px solid #bbf7d0; padding-top:8px;"></div>
                </div>

                <!-- 4 Campos da Evolução -->
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:12px;">
                    <div>
                        <label style="display:block; font-size:12px; font-weight:700; color:#165C9F; margin-bottom:4px;">1. Queixa Principal:</label>
                        <textarea id="ce-queixa" rows="3" style="width:100%; box-sizing:border-box; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; font-family:inherit;">${ctx.camposAtuais.queixa}</textarea>
                    </div>
                    <div>
                        <label style="display:block; font-size:12px; font-weight:700; color:#117864; margin-bottom:4px;">3. Exame Físico / Psíquico:</label>
                        <textarea id="ce-exame" rows="3" style="width:100%; box-sizing:border-box; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; font-family:inherit;">${ctx.camposAtuais.exameFisico}</textarea>
                    </div>
                </div>

                <div style="margin-bottom:10px;">
                    <label style="display:block; font-size:12px; font-weight:700; color:#7d3c98; margin-bottom:4px;">2. História Mórbida Atual (HMA):</label>
                    <textarea id="ce-hma" rows="5" style="width:100%; box-sizing:border-box; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; font-family:inherit;">${ctx.camposAtuais.historiaMorbidaAtual}</textarea>
                </div>

                <div style="display:grid; grid-template-columns: 2fr 1fr; gap:10px; margin-bottom:14px;">
                    <div>
                        <label style="display:block; font-size:12px; font-weight:700; color:#b9770e; margin-bottom:4px;">4. Conduta:</label>
                        <textarea id="ce-conduta" rows="3" style="width:100%; box-sizing:border-box; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; font-family:inherit;">${ctx.camposAtuais.conduta}</textarea>
                    </div>
                    <div>
                        <label style="display:block; font-size:12px; font-weight:700; color:#334155; margin-bottom:4px;">Grupo de Atendimento:</label>
                        <select id="ce-grupo" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; background:#fff;">
                            ${ctx.gruposOptions.length > 0
                ? ctx.gruposOptions.map(g => `<option value="${g.value}" ${g.value === ctx.camposAtuais.codGrupoAtendimento ? 'selected' : ''}>${g.text}</option>`).join('')
            : `<option value="8" selected>Psicologia / Saúde Mental</option>`}
                        </select>
                    </div>
                </div>

                <!-- Bloco 1: Relatório Obrigatório -->
                <div style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:12px 14px; margin-bottom:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                        <span style="font-size:13px; font-weight:700; color:#0f3d6e;">📋 1. Algo mudou no Relatório Obrigatório?</span>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <button type="button" id="btn-ce-conferir-prot" style="padding:4px 10px; background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc; border-radius:5px; cursor:pointer; font-size:11px; font-weight:700;">
                                🔍 Conferir
                            </button>
                            <select id="ce-tipo-prot" style="padding:4px 8px; border:1px solid #cbd5e1; border-radius:5px; font-size:11px;">
                                <option value="364" ${codProtPadrao === '364' ? 'selected' : ''}>Ficha Servidor (364)</option>
                                <option value="363" ${codProtPadrao === '363' ? 'selected' : ''}>Ficha Dependente (363)</option>
                            </select>
                        </div>
                    </div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                        <label id="lbl-ce-prot-nao" style="display:flex; align-items:flex-start; gap:8px; padding:8px 10px; border:1.5px solid #1b7a46; border-radius:6px; background:#f0fdf4; cursor:pointer; font-size:12px;">
                            <input type="radio" name="ce-mudou-prot" value="nao" checked style="margin-top:2px;">
                            <div>
                                <div style="font-weight:700; color:#15803d;">Nada mudou (Salvar oculto)</div>
                                <div style="font-size:11px; color:#475569;">Copia o relatório anterior, atualiza idade/tempo e salva sem abrir a tela.</div>
                            </div>
                        </label>
                        <label id="lbl-ce-prot-sim" style="display:flex; align-items:flex-start; gap:8px; padding:8px 10px; border:1.5px solid #cbd5e1; border-radius:6px; background:#fff; cursor:pointer; font-size:12px;">
                            <input type="radio" name="ce-mudou-prot" value="sim" style="margin-top:2px;">
                            <div>
                                <div style="font-weight:700; color:#7d3c98;">Algo mudou (Editar aqui)</div>
                                <div style="font-size:11px; color:#475569;">Abre os campos do relatório aqui mesmo para alterar e salvar em segundo plano.</div>
                            </div>
                        </label>
                    </div>
                    <div id="box-ce-editar-prot" style="display:none; margin-top:10px; padding:10px 12px; background:#faf5ff; border:1px solid #d8b4fe; border-radius:6px; font-size:12px;"></div>
                </div>

                <!-- Bloco 2: Declarações e Documentos -->
                <div style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:12px 14px; margin-bottom:14px;">
                    <div style="font-size:13px; font-weight:700; color:#0f3d6e; margin-bottom:8px;">📄 2. Precisa emitir alguma declaração / documento?</div>
                    <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
                        <label style="display:flex; align-items:center; gap:7px; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc; cursor:pointer; font-size:12px; font-weight:600;">
                            <input type="checkbox" id="ce-doc-comparecimento">
                            <span>🕒 Declaração de Comparecimento</span>
                        </label>
                        <label style="display:flex; align-items:center; gap:7px; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc; cursor:pointer; font-size:12px; font-weight:600;">
                            <input type="checkbox" id="ce-doc-porte">
                            <span>🔫 Porte de Arma</span>
                        </label>
                        <label style="display:flex; align-items:center; gap:7px; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc; cursor:pointer; font-size:12px; font-weight:600;">
                            <input type="checkbox" id="ce-doc-encaminhamento">
                            <span>📨 Encaminhamento</span>
                        </label>
                    </div>

                    <div id="box-ce-especialidade" style="display:none; margin-top:10px; padding:9px 11px; background:#eff6ff; border:1px solid #93c5fd; border-radius:6px;">
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                            <span style="font-size:12px; font-weight:700; color:#1e3a8a;">Especialidade do Encaminhamento:</span>
                            <input type="text" id="ce-inp-especialidade" value="Psiquiatria" style="padding:5px 8px; border:1px solid #165C9F; border-radius:5px; font-size:12px; font-weight:bold; width:190px;">
                            ${['Psiquiatria', 'Clínica Médica', 'Neurologia', 'Serviço Social', 'Nutrição'].map(esp => `
                                <button type="button" class="btn-ce-esp-tag" data-esp="${esp}" style="padding:3px 9px; font-size:11px; border:1px solid #165C9F; background:#fff; color:#165C9F; border-radius:12px; cursor:pointer; font-weight:bold;">${esp}</button>
                            `).join('')}
                        </div>
                    </div>

                    <div id="aviso-ce-pontual" style="display:none; margin-top:10px; padding:8px 11px; background:#fffbeb; border:1px solid #fbbf24; border-left:4px solid #d97706; border-radius:6px; font-size:11.5px; color:#92400e; line-height:1.45;"></div>
                </div>

                <!-- Botões Finais -->
                <div style="display:flex; justify-content:flex-end; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <button type="button" id="btn-ce-salvar-sem-assinar" style="padding:11px 18px; background:#165C9F; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:13px; font-weight:700; box-shadow: 0 3px 10px rgba(22,92,159,0.24);">
                            💾 Salvar sem Assinar
                        </button>
                        <button type="button" id="btn-ce-salvar-tudo" style="padding:11px 22px; background:#1b7a46; color:#fff; border:none; border-radius:6px; cursor:pointer; font-size:13.5px; font-weight:700; box-shadow: 0 3px 10px rgba(27,122,70,0.28);">
                            ✓ Salvar e Assinar
                        </button>
                    </div>
                </div>
            `;

            setTimeout(() => corpo.querySelector('#ce-hma')?.focus(), 80);

            corpo.querySelector('#btn-central-abrir-trauma').onclick = () => {
                overlay.remove();
                abrirModalQuestionarioTrauma(ag);
            };

            const btnNuvem = corpo.querySelector('#btn-central-nuvem-ia');
            const painelNuvem = corpo.querySelector('#painel-central-nuvem-ia');
            btnNuvem.onclick = async () => {
                const apiKey = await obterChaveGemini(false);
                if (!apiKey) return;
                painelNuvem.style.display = 'block';
                btnNuvem.disabled = true;
                painelNuvem.innerHTML = `<div style="font-size:12px; color:#15803d; padding:8px;">⏳ Gerando tópicos com base nas últimas sessões...</div>`;
                try {
                    const resColeta = await coletarUltimasEvolucoesPsicologiaPaciente(CONFIG.maxSessoesIA, { prontuario: prontLimpo, nome: ag.nome });
                    const sessoes = resColeta.sessoes.length > 0 ? resColeta.sessoes : [{
                        cabecalho: 'Último registro',
                        queixa: corpo.querySelector('#ce-queixa').value,
                        hma: corpo.querySelector('#ce-hma').value,
                        exameFisico: corpo.querySelector('#ce-exame').value,
                        conduta: corpo.querySelector('#ce-conduta').value
                    }];
                    const nuvem = await extrairNuvemIdeiasComGemini(apiKey, sessoes, resColeta.ctx || ctx);
                    const selSet = { queixa: new Set(), hma: new Set(), exameFisico: new Set(), conduta: new Set() };
                    const mapasCampos = [
                        { k: 'queixa', elId: '#ce-queixa', tit: '1. Queixa Principal' },
                        { k: 'hma', elId: '#ce-hma', tit: '2. História Mórbida Atual (HMA)' },
                        { k: 'exameFisico', elId: '#ce-exame', tit: '3. Exame Físico / Psíquico' },
                        { k: 'conduta', elId: '#ce-conduta', tit: '4. Conduta' }
                    ];

                    const formatarTrechoComPonto = (txt) => {
                        const limpo = String(txt || '').trim().replace(/\.+$/, '');
                        return limpo ? `${limpo}.` : '';
                    };

                    painelNuvem.innerHTML = `
                        <div style="font-size:11px; color:#166534; margin-bottom:6px;">
                            Clique nos tópicos abaixo para inserir diretamente no campo correspondente (separados por ponto):
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                            ${mapasCampos.map(m => `
                                <div style="background:#fff; border:1px solid #dcfce7; border-radius:5px; padding:6px;">
                                    <div style="font-size:11px; font-weight:bold; color:#166534; margin-bottom:4px;">${m.tit}</div>
                                    <div style="display:flex; flex-wrap:wrap; gap:4px;">
                                        ${(nuvem[m.k] || []).map(item => `
                                            <button type="button" class="ce-chip" data-k="${m.k}" data-el="${m.elId}" data-txt="${item.replace(/"/g, '&quot;')}"
                                                style="padding:3px 8px; font-size:11px; border:1px solid #cbd5e1; border-radius:12px; background:#f8fafc; color:#1e293b; cursor:pointer;">
                                                + ${item}
                                            </button>
                                        `).join('')}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    `;

                    painelNuvem.querySelectorAll('.ce-chip').forEach(c => {
                        c.onclick = () => {
                            const k = c.dataset.k;
                            const t = c.dataset.txt;
                            const textarea = corpo.querySelector(c.dataset.el);
                            if (!textarea) return;

                            const frasePonto = formatarTrechoComPonto(t);

                            if (selSet[k].has(t)) {
                                selSet[k].delete(t);
                                c.style.background = '#f8fafc';
                                c.style.color = '#1e293b';
                                c.style.borderColor = '#cbd5e1';
                                c.innerText = `+ ${t}`;

                                const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                textarea.value = textarea.value
                                    .replace(new RegExp(`\\s*${escapar(frasePonto)}`, 'g'), '')
                                    .replace(/^\s+/, '')
                                    .trim();
                            } else {
                                selSet[k].add(t);
                                c.style.background = '#15803d';
                                c.style.color = '#fff';
                                c.style.borderColor = '#15803d';
                                c.innerText = `✓ ${t}`;

                                let atual = textarea.value.trim();
                                if (atual && !/[.!?]$/.test(atual)) {
                                    atual += '.';
                                }
                                textarea.value = atual ? `${atual} ${frasePonto}` : frasePonto;
                            }

                            textarea.dispatchEvent(new Event('input', { bubbles: true }));
                        };
                    });
                } catch (err) {
                    painelNuvem.innerHTML = `<div style="color:#b91c1c; font-size:11.5px;">${sanitizarUrlSemChave(err?.message || String(err))}</div>`;
                } finally {
                    btnNuvem.disabled = false;
                }
            };

            const chkPorte = corpo.querySelector('#ce-doc-porte');
            const chkEncam = corpo.querySelector('#ce-doc-encaminhamento');
            const boxEsp = corpo.querySelector('#box-ce-especialidade');
            const inpEsp = corpo.querySelector('#ce-inp-especialidade');
            const avisoPontual = corpo.querySelector('#aviso-ce-pontual');

            const obterAjustesProtocoloAtuais = async () => {
                const codProt = corpo.querySelector('#ce-tipo-prot').value;
                const querPorte = chkPorte.checked;
                const querEncam = chkEncam.checked;
                const espEncam = inpEsp.value.trim() || 'Psiquiatria';
                const isEncamPsiq = querEncam && normalizarTexto(espEncam).includes('psiquiatria');

                let anosServ = null;
                if (codProt === '364') {
                    const resTempo = await resolverTempoServicoServidor(prontLimpo, ag.nome, false, false);
                    if (resTempo) anosServ = resTempo.anos;
                }

                const ajustes = {
                    idadeTexto: ctx.idade,
                    anosServico: anosServ
                };
                if (querPorte) ajustes.forcarDesarmamentoSim = true;
                else if (precisaReverterDesarmamento) ajustes.forcarDesarmamentoSim = false;

                if (isEncamPsiq) ajustes.forcarEncaminhamentoPsiqSim = true;
                else if (precisaReverterEncamPsiq) ajustes.forcarEncaminhamentoPsiqSim = false;

                return ajustes;
            };

            const carregarDocProtocoloPreparado = async (codFormulario) => {
                const paramRet = serializarJsonImune({
                    arquivoSubtipoDocumento: '0',
                    tipoAtendimento: '2',
                    codSituacao: '1',
                    apenasEasUtilizacaoLogada: '',
                    ordenacao: '',
                    ordenacaoInversa: false,
                    indice: '1',
                    totalRegistros: ''
                });
                const urlCarregar = `/gsus-integrado/preencherFormularioPersonalizado.do?action=carregarInterfacePreencherFormulario` +
                      `&codFormularioPersonalizado=${codFormulario}&parametrosRetorno=${encodeURIComponent(paramRet)}${ctx.dtoParams}`;
                const resp = await fetch(urlCarregar);
                const html = await resp.text();
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const form = doc.querySelector('form[name="preencherFormularioPersonalizadoForm"]');
                if (!form) {
                    throw new Error(`Não foi possível carregar o formulário ${codFormulario}.`);
                }
                const ajustes = await obterAjustesProtocoloAtuais();
                aplicarCamposNoDomVirtualProtocolo(doc, ctx.dadosUltimoProt, ajustes);
                return { doc, form };
            };

            const boxEditar = corpo.querySelector('#box-ce-editar-prot');
            const lblNao = corpo.querySelector('#lbl-ce-prot-nao');
            const lblSim = corpo.querySelector('#lbl-ce-prot-sim');
            const radioNao = corpo.querySelector('input[name="ce-mudou-prot"][value="nao"]');
            const radioSim = corpo.querySelector('input[name="ce-mudou-prot"][value="sim"]');
            let edicaoCustomizadaDoc = null;

            const atualizarEstiloRadiosProt = () => {
                const isSim = radioSim?.checked;
                lblNao.style.borderColor = isSim ? '#cbd5e1' : '#1b7a46';
                lblNao.style.background = isSim ? '#fff' : '#f0fdf4';
                lblSim.style.borderColor = isSim ? '#7d3c98' : '#cbd5e1';
                lblSim.style.background = isSim ? '#faf5ff' : '#fff';
            };

            const montarEditorProtocoloInline = async (forcarRecarregar = false) => {
                if (edicaoCustomizadaDoc && !forcarRecarregar) {
                    boxEditar.style.display = 'block';
                    return;
                }
                boxEditar.style.display = 'block';
                boxEditar.innerHTML = `<div style="color:#6b21a8; padding:8px;">⏳ Carregando campos do relatório obrigatório para edição aqui...</div>`;

                try {
                    const codProt = corpo.querySelector('#ce-tipo-prot').value;
                    const { doc } = await carregarDocProtocoloPreparado(codProt);
                    edicaoCustomizadaDoc = { codFormulario: codProt, valoresPorTr: new Map() };

                    const linhasEditaveis = [];
                    let idx = 0;

                    doc.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] tr').forEach(tr => {
                        const tdLabel = tr.querySelector('td.form_label_left');
                        if (!tdLabel) return;
                        const labelTxt = (tdLabel.textContent || '').replace(/\s+/g, ' ').trim().replace(/:$/, '');
                        const labelNorm = normalizarTexto(labelTxt);
                        if (!labelNorm || labelNorm === 'texto complementar') return;

                        const sel = tr.querySelector('select');
                        const radios = Array.from(tr.querySelectorAll('input[type="radio"]'));
                        const inpText = tr.querySelector('input[type="text"], textarea:not([id^="textoComplementar"])');
                        const proxTr = tr.nextElementSibling;
                        const taComp = (proxTr && proxTr.id && proxTr.id.startsWith('linhaTextoComplementar'))
                        ? proxTr.querySelector('textarea')
                        : null;

                        if (!sel && radios.length === 0 && !inpText && !taComp) return;

                        const key = `campo_${idx++}`;
                        let tipo = 'text';
                        let valorAtual = '';
                        let opcoes = [];

                        if (sel) {
                            tipo = 'select';
                            valorAtual = sel.value;
                            opcoes = Array.from(sel.options).map(o => ({ value: o.value, text: o.textContent.trim() }));
                        } else if (radios.length > 0) {
                            tipo = 'radio';
                            const marcado = radios.find(r => r.checked);
                            valorAtual = marcado ? marcado.value : '';
                            opcoes = radios.map(r => {
                                const tdR = r.closest('td');
                                const tdT = tdR ? tdR.nextElementSibling : null;
                                return { value: r.value, text: (tdT?.textContent || r.value).trim() };
                            });
                        } else if (inpText) {
                            tipo = inpText.tagName === 'TEXTAREA' ? 'textarea' : 'text';
                            valorAtual = inpText.value || '';
                        }

                        const compAtual = taComp ? (taComp.value || '') : '';
                        edicaoCustomizadaDoc.valoresPorTr.set(key, {
                            tipo,
                            valor: valorAtual,
                            comp: compAtual,
                            temComp: Boolean(taComp)
                        });

                        let controleHtml = '';
                        if (tipo === 'select') {
                            controleHtml = `<select class="ce-edit-ctrl" data-key="${key}" data-part="valor" style="width:100%; padding:5px 7px; border:1px solid #cbd5e1; border-radius:4px; font-size:11.5px; background:#fff;">
                                ${opcoes.map(o => `<option value="${o.value}" ${o.value === valorAtual ? 'selected' : ''}>${o.text}</option>`).join('')}
                            </select>`;
                        } else if (tipo === 'radio') {
                            controleHtml = `<div style="display:flex; flex-wrap:wrap; gap:10px;">
                                ${opcoes.map(o => `
                                    <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer; font-size:11.5px;">
                                        <input type="radio" name="ce_rad_${key}" class="ce-edit-ctrl" data-key="${key}" data-part="valor" value="${o.value}" ${o.value === valorAtual ? 'checked' : ''}>
                                        <span>${o.text}</span>
                                    </label>
                                `).join('')}
                            </div>`;
                        } else if (tipo === 'textarea') {
                            controleHtml = `<textarea class="ce-edit-ctrl" data-key="${key}" data-part="valor" rows="2" style="width:100%; box-sizing:border-box; padding:5px 7px; border:1px solid #cbd5e1; border-radius:4px; font-size:11.5px; font-family:inherit;">${valorAtual}</textarea>`;
                        } else if (inpText) {
                            controleHtml = `<input type="text" class="ce-edit-ctrl" data-key="${key}" data-part="valor" value="${valorAtual.replace(/"/g, '&quot;')}" style="width:100%; box-sizing:border-box; padding:5px 7px; border:1px solid #cbd5e1; border-radius:4px; font-size:11.5px;">`;
                        }

                        const compHtml = taComp
                        ? `<textarea class="ce-edit-ctrl" data-key="${key}" data-part="comp" rows="1" placeholder="Texto complementar..." style="width:100%; box-sizing:border-box; margin-top:5px; padding:4px 7px; border:1px dashed #cbd5e1; border-radius:4px; font-size:11px; font-family:inherit;">${compAtual}</textarea>`
                            : '';

                        linhasEditaveis.push(`
                            <div style="background:#fff; border:1px solid #e9d5ff; border-radius:6px; padding:7px 9px;">
                                <div style="font-size:11px; font-weight:700; color:#581c87; margin-bottom:4px;">${labelTxt}</div>
                                ${controleHtml}
                                ${compHtml}
                            </div>
                        `);
                    });

                    boxEditar.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                            <span style="font-weight:700; color:#6b21a8;">✏️ Editando Relatório Obrigatório (${codProt}) nesta tela (salvo em segundo plano):</span>
                            <button type="button" id="btn-fechar-editar-prot" style="border:none; background:none; cursor:pointer; font-size:13px; color:#6b21a8; font-weight:bold;">✕</button>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px; max-height:300px; overflow-y:auto;">
                            ${linhasEditaveis.join('')}
                        </div>
                    `;

                    boxEditar.querySelector('#btn-fechar-editar-prot').onclick = () => {
                        boxEditar.style.display = 'none';
                    };

                    boxEditar.querySelectorAll('.ce-edit-ctrl').forEach(ctrl => {
                        const sync = () => {
                            const entry = edicaoCustomizadaDoc.valoresPorTr.get(ctrl.dataset.key);
                            if (!entry) return;
                            if (ctrl.dataset.part === 'valor') {
                                entry.valor = ctrl.value;
                            } else if (ctrl.dataset.part === 'comp') {
                                entry.comp = ctrl.value;
                            }
                        };
                        ctrl.addEventListener('change', sync);
                        ctrl.addEventListener('input', sync);
                    });
                } catch (err) {
                    boxEditar.innerHTML = `<div style="color:#b91c1c; font-size:11.5px;">❌ ${err?.message || String(err)}</div>`;
                }
            };

            const aplicarEdicaoCustomizadaNoDoc = (doc, codProtAlvo = null) => {
                const codRef = codProtAlvo || codProtPadrao;
                if (!edicaoCustomizadaDoc || edicaoCustomizadaDoc.codFormulario !== codRef) {
                    return false;
                }
                let idx = 0;
                doc.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] tr').forEach(tr => {
                    const tdLabel = tr.querySelector('td.form_label_left');
                    if (!tdLabel) return;
                    const labelNorm = normalizarTexto(tdLabel.textContent);
                    if (!labelNorm || labelNorm === 'texto complementar') return;

                    const sel = tr.querySelector('select');
                    const radios = Array.from(tr.querySelectorAll('input[type="radio"]'));
                    const inpText = tr.querySelector('input[type="text"], textarea:not([id^="textoComplementar"])');
                    const proxTr = tr.nextElementSibling;
                    const taComp = (proxTr && proxTr.id && proxTr.id.startsWith('linhaTextoComplementar'))
                    ? proxTr.querySelector('textarea')
                    : null;

                    if (!sel && radios.length === 0 && !inpText && !taComp) return;

                    const key = `campo_${idx++}`;
                    const entry = edicaoCustomizadaDoc.valoresPorTr.get(key);
                    if (!entry) return;

                    if (sel && entry.tipo === 'select') {
                        sel.value = entry.valor;
                    } else if (radios.length > 0 && entry.tipo === 'radio') {
                        radios.forEach(r => {
                            r.checked = (r.value === entry.valor);
                        });
                        const hdn = doc.querySelector(`input[type="hidden"][name="${radios[0].name}"]`);
                        if (hdn) hdn.value = entry.valor;
                    } else if (inpText && (entry.tipo === 'text' || entry.tipo === 'textarea')) {
                        inpText.value = entry.valor;
                    }

                    if (taComp && entry.temComp) {
                        taComp.value = entry.comp || '';
                    }
                });
                return true;
            };

            if (radioNao) {
                radioNao.onchange = () => {
                    atualizarEstiloRadiosProt();
                    boxEditar.style.display = 'none';
                };
            }

            if (radioSim) {
                radioSim.onchange = async () => {
                    atualizarEstiloRadiosProt();
                    await montarEditorProtocoloInline(false);
                };
            }

            corpo.querySelector('#ce-tipo-prot').onchange = async () => {
                edicaoCustomizadaDoc = null;
                if (radioSim?.checked || boxEditar.style.display === 'block') {
                    await montarEditorProtocoloInline(true);
                }
            };

            corpo.querySelector('#btn-ce-conferir-prot').onclick = async () => {
                if (boxEditar.style.display === 'block' && edicaoCustomizadaDoc?.codFormulario === corpo.querySelector('#ce-tipo-prot').value) {
                    boxEditar.style.display = 'none';
                    return;
                }
                if (radioSim) radioSim.checked = true;
                atualizarEstiloRadiosProt();
                await montarEditorProtocoloInline(false);
            };

            const atualizarAvisosPontuais = () => {
                boxEsp.style.display = chkEncam.checked ? 'block' : 'none';
                const isPsiq = chkEncam.checked && normalizarTexto(inpEsp.value).includes('psiquiatria');
                const itensAtivos = [];
                if (chkPorte.checked) itensAtivos.push('<b>Procedimento de Desarmamento (Porte de Arma) = Sim</b>');
                if (isPsiq) itensAtivos.push('<b>Encaminhamento para Ambulatório de Psiquiatria = Sim</b>');

                if (itensAtivos.length > 0) {
                    avisoPontual.style.display = 'block';
                    avisoPontual.innerHTML = `⚠️ <b>Alteração pontual no Relatório Obrigatório:</b> O sistema vai marcar ${itensAtivos.join(' e ')} automaticamente neste atendimento e <b>reverterá para Não no próximo atendimento</b> deste paciente.`;
                } else {
                    avisoPontual.style.display = 'none';
                }
            };

            chkPorte.onchange = atualizarAvisosPontuais;
            chkEncam.onchange = atualizarAvisosPontuais;
            inpEsp.oninput = atualizarAvisosPontuais;
            corpo.querySelectorAll('.btn-ce-esp-tag').forEach(b => {
                b.onclick = () => {
                    inpEsp.value = b.dataset.esp;
                    atualizarAvisosPontuais();
                };
            });

            const executarSalvamentoCentral = async (irParaAssinatura = true) => {
                const btnSalvarTudo = corpo.querySelector('#btn-ce-salvar-tudo');
                const btnSalvarSemAssinar = corpo.querySelector('#btn-ce-salvar-sem-assinar');

                [btnSalvarTudo, btnSalvarSemAssinar].forEach((b) => {
                    if (b) {
                        b.disabled = true;
                        b.style.opacity = '0.65';
                        b.style.cursor = 'not-allowed';
                    }
                });
                if (irParaAssinatura && btnSalvarTudo) btnSalvarTudo.innerText = '⏳ Salvando...';
                if (!irParaAssinatura && btnSalvarSemAssinar) btnSalvarSemAssinar.innerText = '⏳ Salvando...';

                const valoresEvol = {
                    queixa: corpo.querySelector('#ce-queixa').value.trim(),
                    historiaMorbidaAtual: corpo.querySelector('#ce-hma').value.trim(),
                    exameFisico: corpo.querySelector('#ce-exame').value.trim(),
                    conduta: corpo.querySelector('#ce-conduta').value.trim(),
                    examesAnteriores: ctx.camposAtuais.examesAnteriores || '',
                    justificativa: ctx.camposAtuais.justificativa || '',
                    codGrupoAtendimento: corpo.querySelector('#ce-grupo').value || '8'
                };

                const codProtEscolhido = corpo.querySelector('#ce-tipo-prot')?.value || codProtPadrao;
                const mudouRelatorio = corpo.querySelector('input[name="ce-mudou-prot"]:checked')?.value === 'sim';
                const querComparecimento = corpo.querySelector('#ce-doc-comparecimento').checked;
                const querPorte = chkPorte.checked;
                const querEncam = chkEncam.checked;
                const espEncam = inpEsp.value.trim() || 'Psiquiatria';
                const isEncamPsiq = querEncam && normalizarTexto(espEncam).includes('psiquiatria');

                const totalEtapas = irParaAssinatura ? 4 : 3;

                const setProgresso = (msg) => {
                    corpo.innerHTML = `
                        <div style="text-align:center; padding:55px 15px; color:#0e6251; font-size:14px; font-weight:600;">
                            <div>${msg}</div>
                            <div style="font-size:11.5px; color:#64748b; font-weight:400; margin-top:6px;">Aguarde, não clique novamente.</div>
                        </div>
                    `;
                };

                setProgresso('⏳ Pensando e verificando registros anteriores...');

                try {
                    let maxCodAntes = 0;
                    if (irParaAssinatura) {
                        const arquivosAntes = await buscarArquivosAssinadosPacienteHoje(prontLimpo, ag.data || formatarDataBR(new Date()));
                        maxCodAntes = arquivosAntes.reduce((m, x) => Math.max(m, x.codNum), 0);
                    }

                    setProgresso(`⏳ 1/${totalEtapas}: Salvando evolução clínica (4 campos) no GSUS...`);
                    await salvarEvolucaoBackgroundGSUS(ctx, valoresEvol);

                    if (querPorte || isEncamPsiq) {
                        localStorage.setItem(chavePontual, serializarJsonImune({
                            desarmamento: querPorte,
                            encaminhamentoPsiq: isEncamPsiq
                        }));
                    } else if (precisaReverterDesarmamento || precisaReverterEncamPsiq) {
                        localStorage.removeItem(chavePontual);
                    }

                    if (querComparecimento) {
                        setProgresso(`⏳ 2/${totalEtapas}: Gerando Declaração de Comparecimento...`);
                        const inst = inferirInstituicaoCurtaPaciente(prontLimpo);
                        const horas = calcularIntervaloHoraComparecimento(prontLimpo, ag.hora);
                        const docs = await obterDocumentosPessoaisPacienteGSUS(prontLimpo);
                        await preencherESalvarFormularioPersonalizadoBackground(ctx, '19', (doc) => {
                            const setInp = (n, v) => { const el = doc.querySelector(`input[name="${n}"]`); if (el && v) el.value = v; };
                            setInp('155', docs.rg);
                            setInp('156', docs.cpf);
                            setInp('157', inst);
                            setInp('159', horas.horaInicial);
                            setInp('160', horas.horaFinal);
                        });
                    }

                    if (querPorte) {
                        setProgresso(`⏳ 2/${totalEtapas}: Gerando Declaração de Porte de Arma...`);
                        const nomeProf = detectarUsuarioLogadoTopo();
                        await preencherESalvarFormularioPersonalizadoBackground(ctx, '361', (doc) => {
                            const setInp = (n, v) => { const el = doc.querySelector(`input[name="${n}"]`); if (el && v) el.value = v; };
                            setInp('16002', nomeProf);
                            setInp('16003', 'Restrição do manuseio de arma de fogo');
                            setInp('16004', '001/2022 do CFP');
                        });
                    }

                    if (querEncam) {
                        setProgresso(`⏳ 2/${totalEtapas}: Gerando Encaminhamento (${espEncam})...`);
                        const docs = await obterDocumentosPessoaisPacienteGSUS(prontLimpo);
                        await preencherESalvarFormularioPersonalizadoBackground(ctx, '12', (doc) => {
                            const setInp = (n, v) => { const el = doc.querySelector(`input[name="${n}"]`); if (el && v) el.value = v; };
                            setInp('86', docs.rg);
                            setInp('87', docs.cpf);
                            setInp('88', espEncam);
                        });
                    }

                    localStorage.setItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`, codProtEscolhido === '363' ? 'dependente' : 'servidor');

                    localStorage.setItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`, codProtEscolhido === '363' ? 'dependente' : 'servidor');

                    setProgresso(`⏳ 3/${totalEtapas}: Salvando Relatório Obrigatório (${codProtEscolhido}) em segundo plano...`);
                    let anosServ = null;
                    if (codProtEscolhido === '364') {
                        const resTempo = await resolverTempoServicoServidor(prontLimpo, ag.nome, false, false);
                        if (resTempo) anosServ = resTempo.anos;
                    }

                    const ajustesProt = {
                        idadeTexto: ctx.idade,
                        anosServico: anosServ
                    };
                    if (querPorte) ajustesProt.forcarDesarmamentoSim = true;
                    else if (precisaReverterDesarmamento) ajustesProt.forcarDesarmamentoSim = false;

                    if (isEncamPsiq) ajustesProt.forcarEncaminhamentoPsiqSim = true;
                    else if (precisaReverterEncamPsiq) ajustesProt.forcarEncaminhamentoPsiqSim = false;

                    await preencherESalvarFormularioPersonalizadoBackground(ctx, codProtEscolhido, (doc) => {
                        aplicarCamposNoDomVirtualProtocolo(doc, ctx.dadosUltimoProt, ajustesProt);
                        if (mudouRelatorio) {
                            aplicarEdicaoCustomizadaNoDoc(doc);
                        }
                    });

                    // Caminho 1: SALVAR SEM ASSINAR
                    if (!irParaAssinatura) {
                        sessionStorage.removeItem('gsus_auto_assinar_prontuario');
                        localStorage.removeItem('gsus_auto_assinar_prontuario');
                        localStorage.removeItem('gsus_job_pos_assinatura_central');
                        sessionStorage.removeItem('gsus_modo_assinatura_oculto');

                        setProgresso('✅ 3/3: Tudo salvo com sucesso (sem assinar)!');

                        setTimeout(() => {
                            overlay.remove();
                            if (document.getElementById('grade-semana') && typeof renderizarAgenda === 'function') {
                                renderizarAgenda();
                            } else {
                                window.location.href = '/gsus-integrado/inicial.do?action=carregarEASPadrao';
                            }
                        }, 650);
                        return;
                    }

                    // Caminho 2: SALVAR E ASSINAR
                    const docsParaBaixar = [
                        querComparecimento ? 'Comparecimento' : '',
                        querPorte ? 'Porte_de_Arma' : '',
                        querEncam ? `Encaminhamento_${espEncam}` : ''
                    ].filter(Boolean);

                    sessionStorage.setItem('gsus_auto_assinar_prontuario', prontLimpo);
                    localStorage.setItem('gsus_auto_assinar_prontuario', prontLimpo);
                    sessionStorage.setItem('gsus_modo_assinatura_oculto', '1');
                    localStorage.setItem('gsus_job_pos_assinatura_central', serializarJsonImune({
                        prontuario: prontLimpo,
                        nomePaciente: ag.nome,
                        dataBR: ag.data || formatarDataBR(new Date()),
                        maxCodAntes,
                        qtdDocsEsperados: 1 + docsParaBaixar.length,
                        rotulos: docsParaBaixar,
                        timestamp: Date.now()
                    }));

                    setProgresso('✅ 4/4: Tudo salvo! Iniciando Assinatura Digital...');
                    if (typeof window.gsusMostrarCortinaAssinatura === 'function') {
                        window.gsusMostrarCortinaAssinatura('Preparando assinatura digital...', 'Abrindo documentos recém-salvos...');
                    }
                    overlay.remove();
                    window.location.href = '/gsus-integrado/assinarDocumento.do?action=iniciarProcesso';

                } catch (err) {
                    if (err?.codigo === 'PERMISSAO_ACESSO_NECESSARIA') {
                        overlay.remove();
                        if (confirm('🔒 O GSUS exige justificativa de acesso ao prontuário deste paciente antes de continuar. Deseja abrir a tela de justificativa agora?')) {
                            irParaPesquisarProntuarioComJustificativa(prontLimpo);
                        }
                        return;
                    }
                    corpo.innerHTML = `
                        <div style="background:#fdecea; border:1px solid #d93025; color:#a50e0e; padding:16px; border-radius:8px; font-size:13px;">
                            <b>❌ Erro no processo automático:</b><br><br>${err?.message || String(err)}
                        </div>
                    `;
                }
            };

            corpo.querySelector('#btn-ce-salvar-sem-assinar').onclick = () => executarSalvamentoCentral(false);
            corpo.querySelector('#btn-ce-salvar-tudo').onclick = () => executarSalvamentoCentral(true);

        } catch (errInit) {
            modal.querySelector('#corpo-central-evol').innerHTML = `
                <div style="background:#fdecea; border:1px solid #d93025; color:#a50e0e; padding:16px; border-radius:8px; font-size:13px;">
                    <b>❌ Não foi possível iniciar a evolução rápida:</b><br><br>${errInit?.message || String(errInit)}
                </div>
            `;
        }
    }

        // =========================================================================
        // AUTO-ASSINATURA + RETORNO AUTOMÁTICO + DOWNLOAD DOS PDFS NO PAINEL
        // =========================================================================

        async function salvarCadastroPacienteGSUS(codPaciente, dadosEditados) {
            const prontLimpo = String(codPaciente || '').replace(/\D/g, '');
            if (!prontLimpo) throw new Error('Prontuário inválido.');

            // 1. Prepara a sessão no Struts exatamente como o clique na lupa/alterar faz
            try {
                await fetch(`/gsus-integrado/utilGerenciamento.do?action=verificarSeAtendimentoOutroEas&codigoPaciente=${encodeURIComponent(prontLimpo)}`, {
                    credentials: 'include'
                });
            } catch (e) {}

            // 2. Baixa o HTML completo da ficha de alteração (sem iframe, não pisca a tela!)
            const urlCarregar = `/gsus-integrado/manterPaciente.do?action=carregarInterfaceAlterar&codigoPaciente=${encodeURIComponent(prontLimpo)}`;
            const respFicha = await fetch(urlCarregar, {
                method: 'GET',
                credentials: 'include'
            });
            if (!respFicha.ok) {
                throw new Error(`Falha ao abrir cadastro no GSUS (HTTP ${respFicha.status}).`);
            }

            // O GSUS usa ISO-8859-1 em várias telas; decodificamos preservando acentos
            const bufferFicha = await respFicha.arrayBuffer();
            const ctFicha = respFicha.headers.get('content-type') || '';
            const charsetFicha = /utf-8/i.test(ctFicha) ? 'utf-8' : 'iso-8859-1';
            const htmlFicha = new TextDecoder(charsetFicha).decode(bufferFicha);

            const doc = new DOMParser().parseFromString(htmlFicha, 'text/html');
            const formEl = doc.querySelector('form[name="manterPacienteForm"]') || doc.querySelector('form');
            if (!formEl) {
                throw new Error('Formulário manterPacienteForm não foi retornado pelo GSUS.');
            }

            // 3. Destrava campos que a função salvar('alterar') do GSUS reabilita antes do submit!
            // Se ficarem disabled, o navegador/serializador ignora e o Struts rejeita ou zera os dados.
            formEl.querySelectorAll('[disabled]').forEach(el => {
                el.removeAttribute('disabled');
                el.disabled = false;
            });

            // 4. Aplica as alterações feitas no Modal do Painel nos campos exatos do formulário
            const aplicarValorNoForm = (nomeOuId, novoValor) => {
                if (novoValor === undefined || novoValor === null) return;
                const valorStr = String(novoValor);
                let elementos = Array.from(formEl.querySelectorAll(`[name="${nomeOuId}"]`));
                if (elementos.length === 0) {
                    const porId = formEl.querySelector(`#${nomeOuId}`);
                    if (porId) elementos = [porId];
                }

                if (elementos.length > 0) {
                    elementos.forEach(el => {
                        const tag = el.tagName.toUpperCase();
                        const tipo = (el.type || '').toLowerCase();
                        if (tag === 'SELECT') {
                            const opt = Array.from(el.options).find(o =>
                                                                    o.value === valorStr ||
                                                                    o.text.trim().toUpperCase() === valorStr.trim().toUpperCase()
                                                                   );
                            if (opt) {
                                Array.from(el.options).forEach(o => { o.selected = false; });
                                opt.selected = true;
                                el.value = opt.value;
                            }
                        } else if (tipo === 'radio') {
                            el.checked = (el.value === valorStr);
                        } else if (tipo === 'checkbox') {
                            el.checked = Boolean(novoValor);
                        } else {
                            el.value = valorStr;
                            el.setAttribute('value', valorStr);
                        }
                    });
                } else {
                    const hidden = doc.createElement('input');
                    hidden.type = 'hidden';
                    hidden.name = nomeOuId;
                    hidden.value = valorStr;
                    formEl.appendChild(hidden);
                }
            };

            aplicarValorNoForm('acao', 'alterar');
            if (!formEl.querySelector('[name="codigoPaciente"]')?.value) {
                aplicarValorNoForm('codigoPaciente', prontLimpo);
            }

            // Formata celular e fixo no padrão exato da <mascara tipo="fone"> da aba3: (XX)XXXXX-XXXX e (XX)XXXX-XXXX
            const formatarFoneGSUS = (val, isCelular) => {
                const dig = String(val || '').replace(/\D/g, '');
                if (!dig) return '';
                if (isCelular && dig.length === 11) {
                    return `(${dig.slice(0, 2)})${dig.slice(2, 7)}-${dig.slice(7)}`;
                }
                if (!isCelular && dig.length === 10) {
                    return `(${dig.slice(0, 2)})${dig.slice(2, 6)}-${dig.slice(6)}`;
                }
                return String(val).trim();
            };

            const payloadLimpo = { ...(dadosEditados || {}) };
            if ('telefoneCelular' in payloadLimpo) {
                payloadLimpo.telefoneCelular = formatarFoneGSUS(payloadLimpo.telefoneCelular, true);
                payloadLimpo.telefoneCelularHidden = payloadLimpo.telefoneCelular;
            }
            if ('foneResidencial' in payloadLimpo) {
                payloadLimpo.foneResidencial = formatarFoneGSUS(payloadLimpo.foneResidencial, false);
            }

            // Se o RG exigir apenas números (regra inline da aba2 do GSUS), limpa pontuação para não falhar no backend
            const inpRg = formEl.querySelector('[name="identidade"]');
            const inpComplRg = formEl.querySelector('[name="complementoIdentidade"]');
            const ufRg = formEl.querySelector('[name="ufEmissaoIdentidade"]')?.value || '';
            if (ufRg === 'PR') {
                if (inpRg && inpRg.value) inpRg.value = inpRg.value.replace(/\D/g, '');
                if (inpComplRg && inpComplRg.value) inpComplRg.value = inpComplRg.value.replace(/\D/g, '');
            }

            Object.entries(payloadLimpo).forEach(([campo, valor]) => {
                aplicarValorNoForm(campo, valor);
            });

            // 5. Serializa TODOS os campos do manterPacienteForm em ISO-8859-1 (ou UTF-8 conforme a página)
            // O Struts 1 do GSUS espera percent-encoding em ISO-8859-1 para nomes/ruas com acento!
            const encodeIso88591 = (str) => {
                let out = '';
                const s = String(str ?? '');
                for (let i = 0; i < s.length; i++) {
                    const code = s.charCodeAt(i);
                    if (
                        (code >= 48 && code <= 57) || // 0-9
                        (code >= 65 && code <= 90) || // A-Z
                        (code >= 97 && code <= 122) || // a-z
                        code === 45 || code === 95 || code === 46 || code === 126 // - _ . ~
                    ) {
                        out += s[i];
                    } else if (code === 32) {
                        out += '+';
                    } else if (code <= 0xFF) {
                        out += '%' + code.toString(16).toUpperCase().padStart(2, '0');
                    } else {
                        out += encodeURIComponent(s[i]);
                    }
                }
                return out;
            };

            const paresPost = [];
            formEl.querySelectorAll('input, select, textarea').forEach(el => {
                if (!el.name) return;
                const tipo = (el.type || '').toLowerCase();
                if (tipo === 'button' || tipo === 'submit' || tipo === 'reset' || tipo === 'image' || tipo === 'file') return;
                if ((tipo === 'checkbox' || tipo === 'radio') && !el.checked) return;

                if (el.tagName.toUpperCase() === 'SELECT' && el.multiple) {
                    Array.from(el.selectedOptions).forEach(opt => {
                        paresPost.push(`${encodeIso88591(el.name)}=${encodeIso88591(opt.value)}`);
                    });
                } else {
                    paresPost.push(`${encodeIso88591(el.name)}=${encodeIso88591(el.value ?? '')}`);
                }
            });

            const bodyEncoded = paresPost.join('&');

            // 6. Envia exatamente para a action que descobrimos dentro da função salvar('alterar')!
            const urlSalvar = `/gsus-integrado/manterPaciente.do?action=alterar&codigoPaciente=${encodeURIComponent(prontLimpo)}`;
            const respSalvar = await fetch(urlSalvar, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: bodyEncoded
            });

            const bufRet = await respSalvar.arrayBuffer();
            const ctRet = respSalvar.headers.get('content-type') || '';
            const htmlRetorno = new TextDecoder(/utf-8/i.test(ctRet) ? 'utf-8' : 'iso-8859-1').decode(bufRet);
            const docRet = new DOMParser().parseFromString(htmlRetorno, 'text/html');

            const msgSrv = (docRet.getElementById('msgs_servidor')?.textContent || '').replace(/\s+/g, ' ').trim();
            const msgVerif = (docRet.getElementById('__msgVerificador')?.textContent || '').replace(/\s+/g, ' ').trim();

            const confirmou = Boolean(
                /registro\s+alterad[oa]/i.test(msgSrv) ||
                /registro\s+alterad[oa]/i.test(htmlRetorno) ||
                htmlRetorno.includes('icon_msg_sucesso.png')
            );

            if (!confirmou) {
                const erros = Array.from(docRet.querySelectorAll('#msgs_servidor .msg_erro, #msgs_servidor .msg_aviso, .msg_erro, .msg_aviso'))
                .map(e => (e.textContent || '').replace(/\s+/g, ' ').trim())
                .filter(Boolean)
                .join(' | ');
                throw new Error(erros || msgVerif || msgSrv || `GSUS não confirmou a gravação (HTTP ${respSalvar.status}).`);
            }

            // 7. Limpa os caches locais para obrigar a releitura real do banco
            try {
                localStorage.removeItem(`gsus_docs_pessoais_v2_${prontLimpo}`);
                localStorage.removeItem(`gsus_docs_pessoais_${prontLimpo}`);
            } catch (e) {}

            return { ok: true, mensagem: msgSrv || 'Registro alterado!' };
        }

        async function buscarRegistroProfissionalGSUS(nomeProfissional, codEas = '38810', forcarAtualizacao = false) {
        const nomeAlvo = String(nomeProfissional || '').trim();
        if (!nomeAlvo) return { registro: '', cbo: '', nome: '' };

        const chaveCache = `gsus_reg_prof_${normalizarTexto(nomeAlvo)}_${codEas || '38810'}`;
        if (!forcarAtualizacao) {
            try {
                const cached = JSON.parse(localStorage.getItem(chaveCache) || 'null');
                if (cached && cached.timestamp && (Date.now() - cached.timestamp) < 7 * 24 * 60 * 60 * 1000) {
                    return cached;
                }
            } catch (_) {}
        }

        const params = new URLSearchParams({
            action: 'pesquisar',
            numCpf: '',
            numCns: '',
            nomeProfissional: nomeAlvo,
            codOrgaoEmissorCargaHoraria: '',
            siglaUfCargaHoraria: '',
            numRegistroClasse: '',
            codEas: String(codEas || '38810'),
            statusRegistro: 'A',
            codCbo: '',
            ordenacao: 'nomeProfissional'
        });

        const url = `/gsus-integrado/manterProfissionalSaude.do?${params.toString()}`;
        const resp = await fetch(url, { credentials: 'include' });
        if (!resp.ok) {
            throw new Error(`Falha ao consultar profissional (HTTP ${resp.status})`);
        }

        const html = await resp.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        const divsNome = Array.from(doc.querySelectorAll('div[id$="_nomeProfissional"]'));
        if (!divsNome.length) {
            return { registro: '', cbo: '', nome: nomeAlvo.toUpperCase() };
        }

        const alvoNorm = normalizarTexto(nomeAlvo);
        let escolhido = divsNome.find(d => normalizarTexto(d.textContent) === alvoNorm)
            || divsNome.find(d => normalizarTexto(d.textContent).includes(alvoNorm))
            || divsNome[0];

        const idProf = escolhido.id.replace(/_nomeProfissional$/, '');
        const nomeEncontrado = (escolhido.textContent || nomeAlvo).replace(/\s+/g, ' ').trim().toUpperCase();
        const registroEncontrado = (doc.getElementById(`${idProf}_registroCargaHoraria`)?.textContent || '').replace(/\s+/g, ' ').trim();
        const cboEncontrado = (doc.getElementById(`${idProf}_descCbo`)?.textContent || '').replace(/\s+/g, ' ').trim();

        const resultado = {
            idProfissional: idProf,
            nome: nomeEncontrado,
            registro: registroEncontrado,
            cbo: cboEncontrado,
            timestamp: Date.now()
        };

        try {
            localStorage.setItem(chaveCache, JSON.stringify(resultado));
        } catch (_) {}

        return resultado;
    }

        function abrirModalDeclaracaoManualLocal(ag, docsPessoais = {}) {
            const existente = document.getElementById('gsus-modal-decl-manual');
            if (existente) existente.remove();

            const URL_BRASAO_PARANA = 'https://raw.githubusercontent.com/rafaelprumos/SIMBOLOS/main/BRASAO%20PARANA.png';
            const URL_LOGO_PRUMOS = 'https://raw.githubusercontent.com/rafaelprumos/SIMBOLOS/main/LOGO%20PRUMOS%201.png';

            let srcBrasaoParana = URL_BRASAO_PARANA;
            let srcLogoPrumos = URL_LOGO_PRUMOS;

            const carregarLogoBase64 = (url) => new Promise((resolve) => {
                if (typeof GM_xmlhttpRequest !== 'function') {
                    resolve(url);
                    return;
                }
                try {
                    GM_xmlhttpRequest({
                        method: 'GET',
                        url,
                        responseType: 'blob',
                        onload: (res) => {
                            if (res.status >= 200 && res.status < 300 && res.response) {
                                const reader = new FileReader();
                                reader.onloadend = () => resolve(reader.result || url);
                                reader.onerror = () => resolve(url);
                                reader.readAsDataURL(res.response);
                            } else {
                                resolve(url);
                            }
                        },
                        onerror: () => resolve(url),
                        ontimeout: () => resolve(url)
                    });
                } catch (_) {
                    resolve(url);
                }
            });

            carregarLogoBase64(URL_BRASAO_PARANA).then((res) => { srcBrasaoParana = res; });
            carregarLogoBase64(URL_LOGO_PRUMOS).then((res) => { srcLogoPrumos = res; });

            const detectarGeneroFemininoPorNome = (nomeCompleto) => {
                const primeiro = String(nomeCompleto || '')
                    .trim()
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .toUpperCase()
                    .split(/\s+/)[0] || '';

                if (!primeiro) return false;

                const masculinosComA = new Set([
                    'ADAO', 'ADIEL', 'ADILSON', 'ADMIR', 'ADRIANO', 'ALBINO', 'ALDO', 'ALEXANDRE', 'ALISSON', 'ALLAN', 'ALMIR', 'ANDRÉ', 'ANDRE', 'ANTONIO', 'ARAMIS', 'ARTHUR', 'AYSLAN', 'AUGUSTO', 'BASÍLIO', 'BERNARDO',
                    'BRIAN', 'BRUNO', 'CAIO', 'CARLOS', 'CARLO', 'CAYAN', 'CÉSAR', 'CHRISTIAN', 'CLÁUDIO', 'CLAUDIO', 'CLAUDOMIRO', 'CLEBER', 'CLEIDSON', 'CLEVERSON', 'CLOVIS', 'CONRADO', 'CRISTIAN', 'CRISTIANO', 'DANIEL',
                    'DANILO', 'DANILLO', 'DAVI', 'DEIVISSON', 'DEMEURI', 'DENILSON', 'DERICK', 'DIEGO', 'DIOGO', 'DIÓRGINES', 'DIOVANI', 'DOUGLAS', 'EDGAR', 'EDGOR', 'EDILSON', 'EDISON', 'EDIVAN', 'EDSON', 'EDUARDO',
                    'ELIAS', 'ELIEZER', 'ELISIO', 'ELIVELTON', 'EMANUEL', 'EMERSON', 'ENZO', 'ERIC', 'ERICK', 'ERIVALDO', 'ERON', 'EROS', 'ESTEVAN', 'EVANDRO', 'EVERALDO', 'EVERSON', 'EVERTON', 'FABIANO', 'FABIO', 'FÁBIO',
                    'FABRÍCIO', 'FAGNER', 'FELIPE', 'FELIX', 'FERNANDO', 'FILIPE', 'FLAVIO', 'FLÁVIO', 'FLAYVER', 'FRANCISCO', 'FRANK', 'FREDERICO', 'GABRIEL', 'GEDSON', 'GENNER', 'GEOVANNY', 'GERALDO', 'GERSON',
                    'GILBERTO', 'GIOVANI', 'GIULIANO', 'GLEISOM', 'GRACIANO', 'GUILHERME', 'GUSTAVO', 'HEITOR', 'HELENO', 'HÉLIO', 'HELTON', 'HENRIQUE', 'HÉRICO', 'HEWERTON', 'HUGO', 'IGOR', 'ISAAC', 'ISAÍAS', 'ISMAEL',
                    'ISRAEL', 'ITAMAR', 'IURY', 'IVAN', 'IVONEI', 'JADER', 'JADERSON', 'JAIME', 'JAIR', 'JEFERSON', 'JEFFERSON', 'JETHRO', 'JOAO', 'JOÃO', 'JOEL', 'JOELCIO', 'JOELSON', 'JOHNSON', 'JONATHAN', 'JONATHAS',
                    'JONI', 'JORGE', 'JOSÉ', 'JOSE', 'JOSENILDE', 'JOSIVALDO', 'JOSNEY', 'JOSUE', 'JOVEM', 'JUAN', 'JULIANO', 'JULIO', 'JÚLIO', 'JÚNIOR', 'JUNIO', 'JURANDY', 'KAINÃ', 'KALEB', 'KAUAN', 'KELSON', 'KEVIN',
                    'KEVYN', 'KLEBER', 'KLEBERSON', 'KLEYTON', 'LAUDINER', 'LEANDRO', 'LEO', 'LEONAM', 'LEONARDO', 'LEONCIO', 'LEOVANIR', 'LISANDRO', 'LORENZO', 'LUAN', 'LUCAS', 'LUCCA', 'LUCCAS', 'LUCIANO', 'LUIZ',
                    'LUIS', 'LUKAS', 'LUY', 'MAICO', 'MAICON', 'MARCELINO', 'MARCELO', 'MARCIO', 'MÁRCIO', 'MARCO', 'MARCOS', 'MARCUS', 'MARLON', 'MARVIN', 'MATEUS', 'MATHEUS', 'MAURICIO', 'MAURÍCIO', 'MAURÍLIO', 'MAURO',
                    'MAX', 'MAXWELL', 'MAYCON', 'MICAEL', 'MICHEL', 'MIGUEL', 'MOISÉS', 'MURILO', 'MURILLO', 'NATHAN', 'NATAN', 'NEIMAR', 'NEIVERSON', 'NESTOR', 'NEWTON', 'NICKSON', 'NICOLAS', 'NILSON', 'NIVALDO', 'ODILON',
                    'OLAVIO', 'ORLANDO', 'OSCAR', 'OSMAR', 'OTÁVIO', 'PABLO', 'PAULO', 'PEDRO', 'PETERSON', 'PIERSON', 'RAFAEL', 'RAFHAEL', 'RAMON', 'RANGEL', 'RAUL', 'REGINALDO', 'REINALDO', 'RENAN', 'RENATO', 'RENILSON',
                    'RIAN', 'RICARDO', 'RICHARD', 'RICHARDY', 'ROBERTO', 'RODIAN', 'RODOLPHO', 'RODRIGO', 'ROGER', 'ROGÉRIO', 'ROMARO', 'RONEI', 'RONNY', 'ROQUE', 'RUAN', 'SAMUEL', 'SANDRO', 'SAUL', 'SAULO', 'SÉRGIO',
                    'SERGIO', 'SIDNEI', 'SILVANO', 'SILVIO', 'SOLON', 'STENIO', 'SULLIVAN', 'TALES', 'TALLES', 'TÁRIK', 'THALES', 'THÉO', 'THIAGO', 'TIAGO', 'TIMOTEO', 'ULISSES', 'VALDEIR', 'VALDEMIR', 'VALDEMIRO', 'VALDEVINO',
                    'VALDINEI', 'VALDOMIRO', 'VALTER', 'VANDERSOM', 'VANDERLEI', 'VANDERSON', 'VICENTE', 'VICTOR', 'VÍTOR', 'VINÍCIUS', 'VINICIUS', 'WAGNER', 'WALLACE', 'WALTER', 'WANDERLEY', 'WANNER', 'WEDERSON', 'WELINGTON',
                    'WELLINGTON', 'WENDER', 'WESLLEY', 'WESLEY', 'WILLIAM', 'WILLIAN', 'WILLYAM', 'WILSON', 'WINSTON', 'YAGO', 'YURI', 'YUSUF'
                ]);
                if (masculinosComA.has(primeiro)) return false;

                const femininosSemA = new Set([
                    'ADA', 'ADELIANY', 'ADENILDA', 'ADRIANA', 'ADRIANE', 'ADRIELLI', 'ADERISIA', 'ÁGATHA', 'ALANA', 'ALANNA', 'ALCIANA', 'ALESSANDRA', 'ALEXSANDRA', 'ALICE', 'ALINE', 'ALINNE', 'ALLANA', 'AMANDA', 'ANA', 'ANAIELY',
                    'ANALU', 'ANANDA', 'ANDREIA', 'ANDRESSA', 'ANGELA', 'ANGELICA', 'ANGELINE', 'ANNA', 'ANNY', 'AQUIDAUANA', 'ARACELLE', 'ARIADNE', 'ARIANE', 'ARIELE', 'ARLENE', 'AUDREY', 'BÁRBARA', 'BEATRIZ',
                    'BENITA', 'BIANCA', 'BILANIA', 'BRENDA', 'BRENDHA', 'BRENA', 'BRUNA', 'BRUNESA', 'CACINELI', 'CAMILA', 'CAMILLA', 'CAMILLE', 'CAMYLLA', 'CÂNDIDA', 'CARINA', 'CARLA', 'CARLINA', 'CAROLAINE', 'CAROLINA',
                    'CAROLINNE', 'CASSIA', 'CÁSSIA', 'CATHYSIA', 'CECÍLIA', 'CELINA', 'CICILIA', 'CINTIA', 'CINTYA', 'CLARICE', 'CLARISSA', 'CLÁUDIA', 'CLECI', 'CLEIDINÉA', 'CLEONICE', 'CLEUZA', 'CRISLAINE', 'CRISTIANA',
                    'CRISTIANE', 'CRISTHIANE', 'CYNTHIA', 'DAILA', 'DAIANA', 'DAIANE', 'DAIANY', 'DAÍZA', 'DALINE', 'DAMIANE', 'DAMISA', 'DANIELA', 'DANIELLA', 'DANIELLE', 'DANIELY', 'DANUSA', 'DAYANA', 'DAYANE', 'DAYARA', 'DAYSE',
                    'DEBORA', 'DÉBORA', 'DEISY', 'DENI', 'DENISE', 'DÉSIRÉE', 'DIENIFER', 'DILLANE', 'DIOVANIA', 'DIRCE', 'DIRCENELI', 'DJEINE', 'DORA', 'DORIS', 'EDILEIA', 'EDILAINE', 'EDINA', 'EDINEIA', 'EDNA', 'EDUARDA', 'EIGA',
                    'ELAINE', 'ELIANA', 'ELIANE', 'ELIS', 'ELISA', 'ELISABETE', 'ELISAMA', 'ELISÂNGELA', 'ELISETE', 'ELIZAMA', 'ELIZABET', 'ELLEN', 'ELOISA', 'ELOIZA', 'ELOUISE', 'ELMA', 'EMANUELA', 'EMANUELLE',
                    'EMANUELLY', 'EMILIA', 'EMIRIA', 'ENEIDA', 'ÉRICA', 'ERIKA', 'ESCARLET', 'ESTEFANI', 'ESTELA', 'ESTER', 'ESTEFFANY', 'EVELIN', 'EVELYN', 'FABIANA', 'FABIANE', 'FABIOLA', 'FÁTIMA', 'FERNANDA', 'FLAVIA', 'FLÁVIA',
                    'FLAVIANE', 'FRANCIELE', 'FRANCIENE', 'FRANCIELI', 'FRANCIELLE', 'FRANCINE', 'FRANCISCA', 'FRANCYNNE', 'GABRIELA', 'GABRIELLA', 'GABRIEELLE'.replace('EE', 'E'), 'GABRIELLY', 'GEISYARA', 'GENI', 'GEOVANA', 'GÉSSICA', 'GESSICA',
                    'GEYSIARA', 'GILCLECE', 'GILSINEIA', 'GIOVANA', 'GIOVANNA', 'GIRLEI', 'GISELE', 'GISELLE', 'GISLAINE', 'GISLEINE', 'GIULIANA', 'GLEIZIANE', 'GRACIELE', 'GRACIELI', 'GRAZIELA', 'GRAZIELE', 'HAGATA', 'HALINE',
                    'HARYANNE', 'HELEN', 'HELENA', 'HELOISA', 'HELOÍSA', 'HELOIZY', 'HELOUISE', 'HETIELY', 'HORRANA', 'IALLY', 'IARA', 'ILANA', 'ILANNA', 'ILZELENE', 'INAIARA', 'INGRID', 'INGRYD', 'IOHANNY', 'IRIA', 'IRIS', 'ISABEL',
                    'ISABELA', 'ISABELLA', 'ISABELITA', 'ISABELLY', 'ISADORA', 'ITAMIRES', 'IVANA', 'IVONETE', 'IZABEL', 'IZABELA', 'IZABELLE', 'JACIARA', 'JACIANE', 'JACILENE', 'JACQUELIN', 'JACQUELINE', 'JAMILA', 'JAMILE', 'JANAINA',
                    'JANAINE', 'JANICE', 'JANAYNA', 'JAYNE', 'JEANE', 'JENNIFFER', 'JESICA', 'JÉSSICA', 'JESSICA', 'JÉSSIKA', 'JEZYLÉIA', 'JHENIFER', 'JHENIFFER', 'JHENNYFER', 'JOANA', 'JOHANNY', 'JOICE', 'JOICENI', 'JORDANA', 'JORDANNA',
                    'JORDHANA', 'JOSANA', 'JOSEANE', 'JOSELAINE', 'JOSIANE', 'JOSIELLY', 'JOSY', 'JOVANA', 'JUCELENE', 'JUCELI', 'JUCILENE', 'JULIA', 'JÚLIA', 'JULIANA', 'JULIANNA', 'JULIANE', 'JULIE', 'JULIETE', 'JULLY', 'JUNIA',
                    'JURACI', 'JUSCELAINA', 'JUSCELINE', 'JUSSARAH', 'KAMILA', 'KAMILLA', 'KAMILLE', 'KARINA', 'KARINE', 'KARLA', 'KAROLIN', 'KAROLINE', 'KAROLINNE', 'KATIA', 'KAUANE', 'KEILA', 'KELCYARA', 'KELI', 'KELLIN', 'KELLY', 'KETHEM',
                    'KETHYNER', 'KHRYSTINE', 'KIMBERLY', 'KIRSILANE', 'KLAYMARA', 'KRISTIELEN', 'KYMBERLY', 'LAILA', 'LAIANY', 'LAINY', 'LAINE', 'LAISY', 'LALINI', 'LANA', 'LANESSA', 'LANYFER', 'LARA', 'LARISSA', 'LARISSE', 'LAUANY',
                    'LAUANE', 'LAURA', 'LAURIANE', 'LAUDELINA', 'LETÍCIA', 'LETICIA', 'LIDIA', 'LIDIANE', 'LILIAN', 'LILIANE', 'LIRIANE', 'LIS', 'LISMARI', 'LISIEUX', 'LIV', 'LÍVIA', 'LIVIA', 'LIZ', 'LORENA', 'LORRAINE', 'LUANA', 'LUANE',
                    'LUANI', 'LUARA', 'LUCIANA', 'LUCIELLY', 'LUCILENE', 'LUCIMARA', 'LUDIMILA', 'LUELLEN', 'LUIZA', 'LUMA', 'LUZIA', 'MAGALI', 'MAIRA', 'MAÍRA', 'MAISA', 'MAYSA', 'MANUELA', 'MARA', 'MARCELLA', 'MARCELLY', 'MARCIA',
                    'MÁRCIA', 'MARCIELI', 'MARIA', 'MARIANE', 'MARIANNA', 'MARIANA', 'MARIELE', 'MARILENA', 'MARILENE', 'MARILIA', 'MARILISE', 'MARINA', 'MARINÊS', 'MARIOLI', 'MARISETE', 'MARISTELA', 'MARIVANI', 'MARLI', 'MARLISE', 'MARLEY',
                    'MARTA', 'MARY', 'MAYARA', 'MAYSSUN', 'MELISSA', 'MERILIN', 'MERLIN', 'MICAELA', 'MICHELE', 'MICHELLI', 'MICHELI', 'MICHELLY', 'MIGUELA', 'MIKAELLY', 'MILAINE', 'MILANA', 'MILENA', 'MILLENA', 'MIRELLE', 'MIRIAN',
                    'MISTERDANIA', 'MONIKE', 'MONICA', 'MÔNICA', 'MONISE', 'MORGANA', 'MOYRA', 'MURIELI', 'MYLENA', 'NADIESKA', 'NAIARA', 'NATÁLIA', 'NATALIA', 'NATALIÊ', 'NATHÁLIA', 'NATHALIA', 'NATHALIE', 'NATALY', 'NATTANY',
                    'NAYARA', 'NAYSA', 'NELSI', 'NEROMI', 'NEUZA', 'NEYELI', 'NICOLE', 'NICOLLE', 'NICOLLY', 'NIKOLLE', 'NOELIA', 'NOELI', 'NOUEY', 'ODILLE', 'OLGA', 'OLIVIA', 'ORLIANY', 'PAHOLA', 'PALOMA', 'PAMELA', 'PÂMELA', 'PAOLA',
                    'PAOLLA', 'PATRICIA', 'PATRÍCIA', 'PAULA', 'PAULLA', 'POLIANA', 'POLLYANNA', 'POLYANA', 'PRICILA', 'PRISCILA', 'PRISCILLA', 'QUEZIA', 'QUELI', 'RAFAELA', 'RAIANE', 'RAIMUNDA', 'RAISA', 'RAISSA', 'RAÍSSA', 'RAUANY',
                    'RAQUEL', 'REBEKA', 'REGIANA', 'REGIANE', 'REJANE', 'RENATA', 'RENI', 'RHAISSA', 'RHOANA', 'RITTA', 'ROBERTA', 'ROBETA', 'ROSA', 'ROSANA', 'ROSANGELA', 'ROSÂNGELA', 'ROSELI', 'ROSENI', 'ROSIANE', 'ROSILDA', 'ROSILENE',
                    'ROSIVALDA', 'ROSMERI', 'RUBIA', 'RUTH', 'RUTHNEIA', 'SABRINA', 'SAFIRA', 'SAMANTA', 'SAMILLY', 'SAMIRA', 'SAMUARA', 'SANDRA', 'SARA', 'SARAH', 'SCHEILA', 'SELMA', 'SHEROLIN', 'SHEILA', 'SHELLEY', 'SHIRLEI', 'SHIRLEY',
                    'SIBELI', 'SILVANA', 'SILVIA', 'SILVETE', 'SIMONE', 'SIRLEI', 'SIRLEY', 'SOFIA', 'SOLANGE', 'SORAIA', 'SORAYA', 'STEFANI', 'STEFANIA', 'STEFANIE', 'STÉFANY', 'STEPHANIE', 'STEPHANEI', 'STHEFANY', 'SUE', 'SUELLEN', 'SUELY',
                    'SUMAIA', 'SUNAMITA', 'SUSANE', 'SUSANA', 'TÁBATA', 'TACIANA', 'TACIANY', 'TAILA', 'TAIANE', 'TAISA', 'TAIS', 'THAÍS', 'THAIS', 'TAINÁ', 'TAINARA', 'TALITA', 'TALYTA', 'TAMMY', 'TANIA', 'TÂNIA', 'TANJA', 'TASSIANA',
                    'TASSIANY', 'TATIANA', 'TATIANE', 'TAWANE', 'TAYNA', 'TAYNÁ', 'TAYNARA', 'TÉFANY', 'TEREZINHA', 'THAIANA', 'THAIANE', 'THAIONÁ', 'THAINA', 'THAISA', 'THAÍSA', 'THALISIÊ', 'THALITA', 'THALISSA', 'THAMIRES', 'THAMIRIS', 'THAYNA',
                    'THAYS', 'THAYSA', 'THILAIRY', 'THULLY', 'TUANE', 'VANDA', 'VANESSA', 'VANIELI', 'VANICE', 'VANUSA', 'VÂNIA', 'VERIDIANE', 'VERÔNICA', 'VERSIANE', 'VICTÓRIA', 'VIKTORIA', 'VILMA', 'VIRGI', 'VIRGINIA', 'VITHORIA', 'VITORIA',
                    'VITÓRIA', 'VIVIAN', 'VIVIANE', 'WALLESCA', 'WANA', 'WANESSA', 'WANNA', 'WYTORIA', 'YANNE', 'YARA', 'YASMIN', 'YASMIM', 'YOHANNA', 'YOHANA', 'ZILDA'
                ]);
                if (femininosSemA.has(primeiro)) return true;

                if (primeiro.endsWith('A')) return true;
                return false;
            };

            const obterCargoFormatadoPorGenero = (nomeProf, registroStr, infoExtra = {}) => {
                const isFem = detectarGeneroFemininoPorNome(nomeProf);
                const regUpper = String(registroStr || '').toUpperCase().trim();
                const textoExtra = [
                    infoExtra?.especialidade,
                    infoExtra?.cbo,
                    infoExtra?.cargo,
                    infoExtra?.funcao,
                    infoExtra?.profissao,
                    infoExtra?.ocupacao,
                    ag?.especialidade,
                    ag?.cbo
                ]
                    .filter(Boolean)
                    .join(' ')
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .toUpperCase();

                // 1. Prioriza especialidade/cargo vindo do cadastro quando disponível
                if (/PSICOLOG/.test(textoExtra)) return isFem ? 'Psicóloga' : 'Psicólogo';
                if (/ASSISTENTE\s+SOCIAL|SERVICO\s+SOCIAL/.test(textoExtra)) return 'Assistente Social';
                if (/TERAPEUTA\s+OCUPACIONAL|TERAPIA\s+OCUPACIONAL/.test(textoExtra)) return 'Terapeuta Ocupacional';
                if (/FISIOTERAP/.test(textoExtra)) return 'Fisioterapeuta';
                if (/PSIQUIATR/.test(textoExtra)) return isFem ? 'Médica Psiquiatra' : 'Médico Psiquiatra';
                if (/\bMEDIC/.test(textoExtra)) return isFem ? 'Médica' : 'Médico';
                if (/ENFERMEIR/.test(textoExtra)) return isFem ? 'Enfermeira' : 'Enfermeiro';
                if (/TECNIC[OA]\s+DE\s+ENFERMAGEM/.test(textoExtra)) return isFem ? 'Técnica de Enfermagem' : 'Técnico de Enfermagem';
                if (/NUTRICION/.test(textoExtra)) return 'Nutricionista';
                if (/FONOAUDIOLOG/.test(textoExtra)) return isFem ? 'Fonoaudióloga' : 'Fonoaudiólogo';
                if (/FARMACEUTIC/.test(textoExtra)) return isFem ? 'Farmacêutica' : 'Farmacêutico';
                if (/ODONTOLOG|DENTIST/.test(textoExtra)) return isFem ? 'Cirurgiã-Dentista' : 'Cirurgião-Dentista';
                if (/EDUCADOR[A]?\s+FISIC|EDUCACAO\s+FISIC/.test(textoExtra)) return isFem ? 'Profissional de Educação Física' : 'Profissional de Educação Física';
                if (/PEDAGOG/.test(textoExtra)) return isFem ? 'Pedagoga' : 'Pedagogo';

                // 2. Fallback automático pela sigla do conselho profissional
                if (/\bCRP\b/.test(regUpper)) return isFem ? 'Psicóloga' : 'Psicólogo';
                if (/\bCRESS\b/.test(regUpper)) return 'Assistente Social';
                if (/\bCREFITO\b/.test(regUpper)) {
                    if (/[-/\s]TO\b|\bTO[-/\s]/.test(regUpper)) return 'Terapeuta Ocupacional';
                    if (/[-/\s]F\b/.test(regUpper)) return 'Fisioterapeuta';
                    return 'Terapeuta Ocupacional';
                }
                if (/\bCRM\b/.test(regUpper)) return isFem ? 'Médica' : 'Médico';
                if (/\bCOREN\b/.test(regUpper)) return isFem ? 'Enfermeira' : 'Enfermeiro';
                if (/\bCRN\b/.test(regUpper)) return 'Nutricionista';
                if (/\bCRFA\b|\bCREFONO\b/.test(regUpper)) return isFem ? 'Fonoaudióloga' : 'Fonoaudiólogo';
                if (/\bCRF\b/.test(regUpper)) return isFem ? 'Farmacêutica' : 'Farmacêutico';
                if (/\bCRO\b/.test(regUpper)) return isFem ? 'Cirurgiã-Dentista' : 'Cirurgião-Dentista';
                if (/\bCREF\b/.test(regUpper)) return 'Profissional de Educação Física';

                return '';
            };

            const nomePac = String(ag?.nome || '').trim().toUpperCase();
            const cpfPac = String(docsPessoais?.cpf || '').trim();
            const dataAg = String(ag?.data || '').trim();
            const horaAg = String(ag?.hora || '').trim();
            const profAssinatura = detectarUsuarioLogadoTopo() || 'RAFAEL HENRIQUE FAVERO';
            const nomeProfInicial = String(profAssinatura || '').trim().toUpperCase() || 'PROFISSIONAL RESPONSÁVEL';
            let registroProfAtual = /RAFAEL\s+HENRIQUE\s+FAVERO/i.test(nomeProfInicial) ? 'CRP/PR 08/18072' : '';
            let infoProfGsusAtual = {};

            const calcularTurnoLocal = (horaStr) => {
                const m = String(horaStr || '').match(/^(\d{1,2}):(\d{2})/);
                if (!m) return 'manhã/tarde';
                const h = parseInt(m[1], 10);
                const min = parseInt(m[2], 10);
                const periodo = h < 12 ? 'manhã' : (h < 18 ? 'tarde' : 'noite');
                const hIni = `${String(h).padStart(2, '0')}h${String(min).padStart(2, '0')}`;
                const hFim = `${String((h + 1) % 24).padStart(2, '0')}h${String(min).padStart(2, '0')}`;
                return `${periodo}, das ${hIni} às ${hFim}`;
            };

            const formatarDataExtensoLocal = (dataStr) => {
                const m = String(dataStr || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
                const dt = m ? new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10)) : new Date();
                const dia = String(dt.getDate()).padStart(2, '0');
                const mes = dt.toLocaleDateString('pt-BR', { month: 'long' });
                const ano = dt.getFullYear();
                return `${dia} de ${mes} de ${ano}`;
            };

            const escaparHtml = (str) => String(str || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');

            const hojeExtenso = formatarDataExtensoLocal(formatarDataBR(new Date()));
            const dataDocInicial = dataAg ? formatarDataExtensoLocal(dataAg) : hojeExtenso;
            const turnoInicial = calcularTurnoLocal(horaAg);

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-decl-manual';
            overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(15, 23, 42, 0.58);
            z-index: 100025; display: flex; align-items: center; justify-content: center;
            padding: 12px; box-sizing: border-box;
        `;

            const modal = document.createElement('div');
            modal.style.cssText = `
            background: #fff; border-radius: 10px; width: 540px; max-width: 96%;
            padding: 16px 18px; box-shadow: 0 16px 40px rgba(0,0,0,0.32);
            font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b;
        `;

            const estiloInp = 'width:100%; box-sizing:border-box; padding:6px 8px; border:1px solid #cbd5e1; border-radius:5px; font-size:11.5px; background:#fff;';
            const estiloLbl = 'display:block; font-size:10.5px; font-weight:700; color:#334155; margin-bottom:3px;';

const prontDecl = String(ag?.prontuario || '').replace(/\D/g, '');
            const chaveAcompCache = prontDecl
                ? `gsus_acompanhantes_decl_${prontDecl}`
                : `gsus_acompanhantes_decl_nome_${normalizarTexto(nomePac)}`;

            const lerMemoriaAcompanhantes = () => {
                try {
                    const obj = JSON.parse(localStorage.getItem(chaveAcompCache) || 'null');
                    if (obj && typeof obj === 'object') {
                        return {
                            ultimoNome: String(obj.ultimoNome || '').trim(),
                            ultimoCpf: String(obj.ultimoCpf || '').trim(),
                            lista: Array.isArray(obj.lista) ? obj.lista : []
                        };
                    }
                } catch (_) {}
                return { ultimoNome: '', ultimoCpf: '', lista: [] };
            };

            let memoriaAcomp = lerMemoriaAcompanhantes();
            let filiacaoGsus = {
                nomeMae: String(docsPessoais?.nomeMae || '').trim().toUpperCase(),
                nomePai: String(docsPessoais?.nomePai || '').trim().toUpperCase(),
                nomeResponsavel: String(docsPessoais?.nomeResponsavel || '').trim().toUpperCase(),
                cpfResponsavel: String(docsPessoais?.cpfResponsavel || '').trim()
            };

            const formatarCpfInputAcomp = (val) => {
                const dig = String(val || '').replace(/\D/g, '');
                if (dig.length === 11) return formatarCpfMascara(dig);
                return String(val || '').trim();
            };

            const salvarAcompanhanteNaMemoria = (nomeVal, cpfVal) => {
                const nLimpo = String(nomeVal || '').replace(/\s+/g, ' ').trim().toUpperCase();
                const cLimpo = formatarCpfInputAcomp(cpfVal);
                if (!nLimpo && !cLimpo) return;

                const mem = lerMemoriaAcompanhantes();
                if (nLimpo) {
                    mem.ultimoNome = nLimpo;
                    mem.ultimoCpf = cLimpo;
                    const nNorm = normalizarTexto(nLimpo);
                    const idxExist = mem.lista.findIndex(x => normalizarTexto(x.nome) === nNorm);
                    if (idxExist >= 0) {
                        mem.lista[idxExist].nome = nLimpo;
                        if (cLimpo) mem.lista[idxExist].cpf = cLimpo;
                    } else {
                        mem.lista.unshift({ nome: nLimpo, cpf: cLimpo, rotulo: '' });
                    }
                } else if (cLimpo && mem.ultimoNome) {
                    mem.ultimoCpf = cLimpo;
                    const idxUltimo = mem.lista.findIndex(x => normalizarTexto(x.nome) === normalizarTexto(mem.ultimoNome));
                    if (idxUltimo >= 0) mem.lista[idxUltimo].cpf = cLimpo;
                }

                mem.lista = mem.lista.slice(0, 10);
                memoriaAcomp = mem;
                try {
                    localStorage.setItem(chaveAcompCache, JSON.stringify(mem));
                } catch (_) {}
            };

            const montarCandidatosAcompanhante = () => {
                const mapa = new Map();
                const adicionarCand = (nome, cpf = '', tag = '') => {
                    const n = String(nome || '').replace(/\s+/g, ' ').trim().toUpperCase();
                    if (!n || n.length < 2) return;
                    const k = normalizarTexto(n);
                    const existenteCand = mapa.get(k);
                    const cpfFmt = formatarCpfInputAcomp(cpf);
                    if (!existenteCand) {
                        mapa.set(k, { nome: n, cpf: cpfFmt, tag });
                    } else {
                        if (!existenteCand.cpf && cpfFmt) existenteCand.cpf = cpfFmt;
                        if (!existenteCand.tag && tag) existenteCand.tag = tag;
                    }
                };

                if (filiacaoGsus.nomeMae) adicionarCand(filiacaoGsus.nomeMae, '', 'Mãe');
                if (filiacaoGsus.nomePai) adicionarCand(filiacaoGsus.nomePai, '', 'Pai');
                if (filiacaoGsus.nomeResponsavel) adicionarCand(filiacaoGsus.nomeResponsavel, filiacaoGsus.cpfResponsavel, 'Resp.');

                (memoriaAcomp.lista || []).forEach(item => {
                    if (item?.nome) adicionarCand(item.nome, item.cpf || '', item.rotulo || 'Salvo');
                });

                if (memoriaAcomp.ultimoNome) {
                    adicionarCand(memoriaAcomp.ultimoNome, memoriaAcomp.ultimoCpf || '', 'Salvo');
                }

                return Array.from(mapa.values());
            };

            modal.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #165C9F; padding-bottom:8px; margin-bottom:12px;">
                <div>
                    <div style="font-size:14.5px; font-weight:700; color:#0f3d6e;">📄 Declaração Manual (Local / Sem GSUS)</div>
                    <div style="font-size:11px; color:#64748b;">Apenas monta e imprime/salva em PDF — não envia nada ao GSUS</div>
                </div>
                <button type="button" id="fechar-decl-manual" style="border:none; background:#e2e8f0; border-radius:50%; width:26px; height:26px; cursor:pointer; font-weight:bold;">✕</button>
            </div>

            <div style="margin-bottom:9px;">
                <label style="${estiloLbl}">Tipo de Documento</label>
                <select id="dm-tipo" style="${estiloInp} font-weight:600;">
                    <option value="comparecimento">Declaração de Comparecimento</option>
                    <option value="acompanhamento">Declaração de Acompanhamento</option>
                    <option value="encaminhamento">Encaminhamento Psiquiátrico</option>
                </select>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:9px;">
                <div>
                    <label style="${estiloLbl}">Paciente</label>
                    <input type="text" id="dm-paciente" value="${nomePac.replace(/"/g, '&quot;')}" style="${estiloInp}">
                </div>
                <div>
                    <label style="${estiloLbl}">CPF Paciente</label>
                    <input type="text" id="dm-cpf-pac" value="${cpfPac.replace(/"/g, '&quot;')}" placeholder="000.000.000-00" style="${estiloInp}">
                </div>

                <div id="dm-wrap-acomp" style="display:none;">
                    <label style="${estiloLbl}">Acompanhante</label>
                    <input type="text" id="dm-acomp" list="dm-lista-acomp-sug" value="${memoriaAcomp.ultimoNome.replace(/"/g, '&quot;')}" placeholder="Escolha abaixo ou digite o nome..." style="${estiloInp}">
                    <datalist id="dm-lista-acomp-sug"></datalist>
                </div>
                <div id="dm-wrap-cpf-acomp" style="display:none;">
                    <label style="${estiloLbl}">CPF Acompanhante</label>
                    <input type="text" id="dm-cpf-acomp" value="${memoriaAcomp.ultimoCpf.replace(/"/g, '&quot;')}" placeholder="000.000.000-00 (fica salvo)" style="${estiloInp}">
                </div>
                <div id="dm-wrap-chips-acomp" style="display:none; grid-column:1 / -1; margin-top:-2px;">
                    <div id="dm-chips-acomp-box" style="display:flex; flex-wrap:wrap; align-items:center; gap:5px;"></div>
                </div>

                <div>
                    <label style="${estiloLbl}">Data</label>
                    <input type="text" id="dm-data" value="${dataDocInicial.replace(/"/g, '&quot;')}" style="${estiloInp}">
                </div>
                <div id="dm-wrap-horario">
                    <label style="${estiloLbl}">Turno e Horário</label>
                    <input type="text" id="dm-horario" value="${turnoInicial.replace(/"/g, '&quot;')}" style="${estiloInp}">
                </div>
                <div id="dm-wrap-desde" style="display:none; grid-column:1 / -1;">
                    <label style="${estiloLbl}">Acompanhamento desde (opcional)</label>
                    <input type="text" id="dm-desde" placeholder="Ex: fevereiro de 2026" style="${estiloInp}">
                </div>
            </div>

            <div style="margin-bottom:12px;">
                <label style="${estiloLbl}">Texto do Documento (editável)</label>
                <textarea id="dm-texto" rows="4" style="${estiloInp} background:#f8fafc; line-height:1.45; resize:vertical;"></textarea>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" id="dm-cancelar" style="padding:7px 13px; background:#e2e8f0; color:#334155; border:none; border-radius:6px; cursor:pointer; font-weight:600; font-size:12px;">Cancelar</button>
                <button type="button" id="dm-gerar-pdf" style="padding:7px 15px; background:#165C9F; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:700; font-size:12px;">🖨️ Gerar PDF / Imprimir</button>
            </div>
        `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            const promessaInfoProf = buscarRegistroProfissionalGSUS(nomeProfInicial, '38810', false)
                .then((infoProf) => {
                    if (infoProf) {
                        infoProfGsusAtual = infoProf;
                        if (infoProf.registro) {
                            registroProfAtual = infoProf.registro;
                        }
                    }
                })
                .catch(() => {});

            const selTipo = modal.querySelector('#dm-tipo');
            const wrapAcomp = modal.querySelector('#dm-wrap-acomp');
            const wrapCpfAcomp = modal.querySelector('#dm-wrap-cpf-acomp');
            const wrapChipsAcomp = modal.querySelector('#dm-wrap-chips-acomp');
            const chipsAcompBox = modal.querySelector('#dm-chips-acomp-box');
            const datalistAcomp = modal.querySelector('#dm-lista-acomp-sug');
            const inpAcomp = modal.querySelector('#dm-acomp');
            const inpCpfAcomp = modal.querySelector('#dm-cpf-acomp');
            const wrapHorario = modal.querySelector('#dm-wrap-horario');
            const wrapDesde = modal.querySelector('#dm-wrap-desde');
            const taTexto = modal.querySelector('#dm-texto');

            const renderizarOpcoesAcompanhante = (carregandoGsus = false) => {
                const candidatos = montarCandidatosAcompanhante();
                const nomeAtualNorm = normalizarTexto(inpAcomp.value);

                datalistAcomp.innerHTML = candidatos
                    .map(c => `<option value="${c.nome.replace(/"/g, '&quot;')}">${c.tag ? `${c.tag}${c.cpf ? ` • ${c.cpf}` : ''}` : c.cpf}</option>`)
                    .join('');

                if (candidatos.length === 0) {
                    chipsAcompBox.innerHTML = carregandoGsus
                        ? `<span style="font-size:10.5px; color:#64748b;">⏳ Buscando filiação (mãe/pai) no cadastro do GSUS...</span>`
                        : `<span style="font-size:10.5px; color:#64748b;">💡 Digite o acompanhante e o CPF acima — ficará salvo automaticamente para os próximos atendimentos.</span>`;
                    return;
                }

                chipsAcompBox.innerHTML = `
                    <span style="font-size:10.5px; font-weight:700; color:#475569;">Escolher rápido:</span>
                    ${candidatos.map((c, idx) => {
                        const ativo = nomeAtualNorm && nomeAtualNorm === normalizarTexto(c.nome);
                        const bg = ativo ? '#165C9F' : '#f1f5f9';
                        const cor = ativo ? '#fff' : '#1e293b';
                        const borda = ativo ? '#165C9F' : '#cbd5e1';
                        const prefixo = c.tag ? `<b>${escaparHtml(c.tag)}:</b> ` : '';
                        const sufixoCpf = c.cpf ? ` <span style="opacity:0.82; font-size:9.5px;">(${escaparHtml(c.cpf)})</span>` : '';
                        return `
                            <button type="button" class="dm-chip-acomp-item" data-idx="${idx}"
                                title="Clique para usar ${c.nome.replace(/"/g, '&quot;')}${c.cpf ? ` — CPF: ${c.cpf}` : ''}"
                                style="padding:3px 8px; border-radius:999px; border:1px solid ${borda}; background:${bg}; color:${cor}; font-size:10.5px; cursor:pointer; line-height:1.3;">
                                ${prefixo}${escaparHtml(c.nome)}${sufixoCpf}
                            </button>
                        `;
                    }).join('')}
                    <button type="button" id="dm-btn-limpar-acomp-campos" title="Limpar campos para digitar outro acompanhante (mantém os salvos na lista)"
                        style="padding:2px 7px; border-radius:999px; border:1px dashed #94a3b8; background:#fff; color:#64748b; font-size:10px; cursor:pointer;">
                        + Outro
                    </button>
                `;

                chipsAcompBox.querySelectorAll('.dm-chip-acomp-item').forEach(btn => {
                    btn.onclick = () => {
                        const cand = candidatos[parseInt(btn.dataset.idx, 10)];
                        if (!cand) return;
                        inpAcomp.value = cand.nome;
                        inpCpfAcomp.value = cand.cpf || '';
                        salvarAcompanhanteNaMemoria(cand.nome, cand.cpf || '');
                        atualizarVisibilidadeETexto();
                        renderizarOpcoesAcompanhante(false);
                        if (!cand.cpf) inpCpfAcomp.focus();
                    };
                });

                const btnOutro = chipsAcompBox.querySelector('#dm-btn-limpar-acomp-campos');
                if (btnOutro) {
                    btnOutro.onclick = () => {
                        inpAcomp.value = '';
                        inpCpfAcomp.value = '';
                        atualizarVisibilidadeETexto();
                        renderizarOpcoesAcompanhante(false);
                        inpAcomp.focus();
                    };
                }
            };

            const atualizarVisibilidadeETexto = () => {
                const tipo = selTipo.value;
                const isAcomp = tipo === 'acompanhamento';
                wrapAcomp.style.display = isAcomp ? 'block' : 'none';
                wrapCpfAcomp.style.display = isAcomp ? 'block' : 'none';
                wrapChipsAcomp.style.display = isAcomp ? 'block' : 'none';
                wrapHorario.style.display = (tipo === 'comparecimento' || isAcomp) ? 'block' : 'none';
                wrapDesde.style.display = tipo === 'encaminhamento' ? 'block' : 'none';

                const pac = modal.querySelector('#dm-paciente').value.trim() || '_______________________________________________';
                const cpf = modal.querySelector('#dm-cpf-pac').value.trim() || '_________________________';
                const acomp = inpAcomp.value.trim() || '_______________________________________________';
                const cpfAc = inpCpfAcomp.value.trim() || '_________________________';
                const dt = modal.querySelector('#dm-data').value.trim();
                const hr = modal.querySelector('#dm-horario').value.trim();
                const desde = modal.querySelector('#dm-desde').value.trim();

                const trechoPeriodo = hr
                    ? (hr.includes('das ') ? `no período ${hr.startsWith('da ') || hr.startsWith('do ') ? hr : `da ${hr}`}` : `no período da ${hr}`)
                    : '';
                const sufixoDataHora = [dt ? `em ${dt}` : '', trechoPeriodo].filter(Boolean).join(', ');

                if (tipo === 'comparecimento') {
                    taTexto.value = `Declaro para os devidos fins que ${pac}, registrado(a) sob o CPF n° ${cpf}, compareceu neste Centro de Atendimento Psicossocial da Segurança Pública do Paraná${sufixoDataHora ? `, ${sufixoDataHora}` : ''}.`;
                } else if (isAcomp) {
                    taTexto.value = `Declaro para os devidos fins que ${acomp}, CPF ${cpfAc}, esteve acompanhando o(a) paciente ${pac} neste Centro de Atendimento Psicossocial da Segurança Pública do Paraná${sufixoDataHora ? `, ${sufixoDataHora}` : ''}.`;
                } else if (tipo === 'encaminhamento') {
                    taTexto.value = `Encaminho o(a) paciente ${pac}, registrado(a) sob o CPF n° ${cpf}, para atendimento com profissional médico psiquiatra.` +
                        (desde ? ` O(A) mesmo(a) encontra-se sob meus cuidados psicológicos desde ${desde}.` : '');
                }
            };

            // Quando o usuário seleciona/digita o nome de um acompanhante já conhecido, puxa o CPF salvo dele e persiste tudo
            const aoAlterarCamposAcomp = (formatarCpfAgora = false) => {
                if (formatarCpfAgora && inpCpfAcomp.value.replace(/\D/g, '').length === 11) {
                    inpCpfAcomp.value = formatarCpfMascara(inpCpfAcomp.value);
                }
                const nomeDigitadoNorm = normalizarTexto(inpAcomp.value);
                if (nomeDigitadoNorm && !inpCpfAcomp.value.trim()) {
                    const candMatch = montarCandidatosAcompanhante().find(c => normalizarTexto(c.nome) === nomeDigitadoNorm && c.cpf);
                    if (candMatch) inpCpfAcomp.value = candMatch.cpf;
                }
                if (inpAcomp.value.trim()) {
                    salvarAcompanhanteNaMemoria(inpAcomp.value, inpCpfAcomp.value);
                }
                atualizarVisibilidadeETexto();
                renderizarOpcoesAcompanhante(false);
            };

            inpAcomp.addEventListener('input', () => {
                const candExato = montarCandidatosAcompanhante().find(c => normalizarTexto(c.nome) === normalizarTexto(inpAcomp.value));
                if (candExato && candExato.cpf && !inpCpfAcomp.value.trim()) {
                    inpCpfAcomp.value = candExato.cpf;
                }
                if (inpAcomp.value.trim()) {
                    salvarAcompanhanteNaMemoria(inpAcomp.value, inpCpfAcomp.value);
                }
                atualizarVisibilidadeETexto();
            });
            inpAcomp.addEventListener('blur', () => aoAlterarCamposAcomp(false));
            inpAcomp.addEventListener('change', () => aoAlterarCamposAcomp(false));

            inpCpfAcomp.addEventListener('input', () => {
                if (inpAcomp.value.trim()) {
                    salvarAcompanhanteNaMemoria(inpAcomp.value, inpCpfAcomp.value);
                }
                atualizarVisibilidadeETexto();
            });
            inpCpfAcomp.addEventListener('blur', () => aoAlterarCamposAcomp(true));
            inpCpfAcomp.addEventListener('change', () => aoAlterarCamposAcomp(true));

            ['#dm-tipo', '#dm-paciente', '#dm-cpf-pac', '#dm-data', '#dm-horario', '#dm-desde'].forEach(seletor => {
                modal.querySelector(seletor).addEventListener('input', atualizarVisibilidadeETexto);
                modal.querySelector(seletor).addEventListener('change', atualizarVisibilidadeETexto);
            });

            // Se o cache antigo ainda não tinha nomeMae / nomePai, busca em segundo plano no GSUS e atualiza os botões de escolha
            if (prontDecl && !filiacaoGsus.nomeMae && !filiacaoGsus.nomePai && typeof obterDocumentosPessoaisPacienteGSUS === 'function') {
                renderizarOpcoesAcompanhante(true);
                obterDocumentosPessoaisPacienteGSUS(prontDecl, true)
                    .then((novosDocs) => {
                        if (!document.body.contains(modal)) return;
                        if (novosDocs) {
                            filiacaoGsus = {
                                nomeMae: String(novosDocs.nomeMae || '').trim().toUpperCase(),
                                nomePai: String(novosDocs.nomePai || '').trim().toUpperCase(),
                                nomeResponsavel: String(novosDocs.nomeResponsavel || '').trim().toUpperCase(),
                                cpfResponsavel: String(novosDocs.cpfResponsavel || '').trim()
                            };
                            const inpCpfPac = modal.querySelector('#dm-cpf-pac');
                            if (inpCpfPac && !inpCpfPac.value.trim() && novosDocs.cpf) {
                                inpCpfPac.value = novosDocs.cpf;
                                atualizarVisibilidadeETexto();
                            }
                        }
                        renderizarOpcoesAcompanhante(false);
                    })
                    .catch(() => {
                        if (document.body.contains(modal)) renderizarOpcoesAcompanhante(false);
                    });
            } else {
                renderizarOpcoesAcompanhante(false);
            }

            atualizarVisibilidadeETexto();

            const fechar = () => overlay.remove();
            overlay.onclick = (e) => { if (e.target === overlay) fechar(); };
            modal.querySelector('#fechar-decl-manual').onclick = fechar;
            modal.querySelector('#dm-cancelar').onclick = fechar;

            modal.querySelector('#dm-gerar-pdf').onclick = async () => {
                const btnGerar = modal.querySelector('#dm-gerar-pdf');
                const txtBtnOriginal = btnGerar.innerHTML;
                btnGerar.disabled = true;
                btnGerar.innerHTML = '⏳ Preparando...';

                try {
                    await Promise.race([
                        promessaInfoProf,
                        new Promise((r) => setTimeout(r, 1500))
                    ]);

                    if (srcBrasaoParana === URL_BRASAO_PARANA || srcLogoPrumos === URL_LOGO_PRUMOS) {
                        const [b1, b2] = await Promise.all([
                            srcBrasaoParana === URL_BRASAO_PARANA ? carregarLogoBase64(URL_BRASAO_PARANA) : Promise.resolve(srcBrasaoParana),
                            srcLogoPrumos === URL_LOGO_PRUMOS ? carregarLogoBase64(URL_LOGO_PRUMOS) : Promise.resolve(srcLogoPrumos)
                        ]);
                        srcBrasaoParana = b1;
                        srcLogoPrumos = b2;
                    }
                } finally {
                    btnGerar.disabled = false;
                    btnGerar.innerHTML = txtBtnOriginal;
                }

                const cargoProf = obterCargoFormatadoPorGenero(nomeProfInicial, registroProfAtual, infoProfGsusAtual);
                let linhaCargoRegistroHtml = '';
                if (cargoProf && registroProfAtual) {
                    const regLimpo = String(registroProfAtual).trim();
                    // Evita duplicar caso o registro já traga o nome do cargo escrito antes
                    const jaTemCargo = regLimpo.toLowerCase().startsWith(cargoProf.toLowerCase());
                    const textoCombinado = jaTemCargo ? regLimpo : `${cargoProf} - ${regLimpo}`;
                    linhaCargoRegistroHtml = `${escaparHtml(textoCombinado)}<br>`;
                } else if (registroProfAtual) {
                    linhaCargoRegistroHtml = `${escaparHtml(registroProfAtual.trim())}<br>`;
                } else if (cargoProf) {
                    linhaCargoRegistroHtml = `${escaparHtml(cargoProf)}<br>`;
                }

                const tipo = selTipo.value;
                const corpoTxt = taTexto.value;
                const pacNome = modal.querySelector('#dm-paciente').value.trim() || 'DECLARACAO';
                const dataDocAtual = modal.querySelector('#dm-data').value.trim();

                let tituloHtml = 'DECLARAÇÃO';
                let nomeArq = 'DECLARACAO';
                if (tipo === 'comparecimento') {
                    tituloHtml = 'DECLARAÇÃO DE COMPARECIMENTO';
                    nomeArq = 'DECLARACAO DE COMPARECIMENTO';
                } else if (tipo === 'acompanhamento') {
                    tituloHtml = 'DECLARAÇÃO DE ACOMPANHAMENTO';
                    nomeArq = 'DECLARACAO DE ACOMPANHAMENTO';
                } else if (tipo === 'encaminhamento') {
                    tituloHtml = 'ENCAMINHAMENTO MÉDICO PSIQUIÁTRICO';
                    nomeArq = 'ENCAMINHAMENTO PSIQUIATRICO';
                }

                const w = window.open('', '_blank', 'width=880,height=720');
                if (!w) {
                    alert('Pop-up bloqueado pelo navegador. Permita pop-ups para gerar o PDF.');
                    return;
                }

                w.document.write(`
                <html><head><title>${escaparHtml(nomeArq)} - ${escaparHtml(pacNome)}</title>
                <style>
                    @page { size: A4; margin: 2cm; }
                    * { box-sizing: border-box; }
                    html, body {
                        margin: 0;
                        padding: 0;
                        font-family: Arial, sans-serif;
                        color: #111;
                        background: #fff;
                    }
                    body {
                        padding: 2cm;
                    }
                    @media print {
                        body {
                            padding: 0;
                        }
                    }
                    .folha {
                        min-height: calc(29.7cm - 4cm);
                        display: flex;
                        flex-direction: column;
                        justify-content: space-between;
                    }
                    .topo-doc {
                        display: flex;
                        align-items: center;
                        justify-content: space-between;
                        gap: 16px;
                        margin-bottom: 54px;
                    }
                    .logo-box {
                        width: 78px;
                        height: 78px;
                        flex-shrink: 0;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    }
                    .logo-box img {
                        max-width: 100%;
                        max-height: 100%;
                        width: auto;
                        height: auto;
                        object-fit: contain;
                        display: block;
                    }
                    .cab-centro {
                        flex: 1;
                        text-align: center;
                        font-size: 13px;
                        font-weight: 600;
                        line-height: 1.42;
                        letter-spacing: 0.2px;
                    }
                    .titulo-doc {
                        text-align: center;
                        font-size: 16.5px;
                        font-weight: bold;
                        letter-spacing: 0.4px;
                        margin-bottom: 42px;
                        text-transform: uppercase;
                    }
                    .corpo-doc {
                        font-size: 14.5px;
                        line-height: 1.65;
                        text-align: justify;
                        text-indent: 48px;
                        margin: 0 0 56px 0;
                        white-space: pre-wrap;
                    }
                    .data-doc {
                        text-align: right;
                        font-size: 14.5px;
                        margin: 0 0 24px 0;
                    }
                    .rodape-bloco {
                        text-align: center;
                    }
                    .assinatura-doc {
                        font-size: 13.5px;
                        line-height: 1.45;
                        margin-bottom: 44px;
                    }
                    .linha-rodape {
                        font-size: 11px;
                        line-height: 1.45;
                        color: #222;
                    }
                </style></head><body>
                    <div class="folha">
                        <div>
                            <div class="topo-doc">
                                <div class="logo-box">
                                    <img src="${srcBrasaoParana}" alt="Brasão do Paraná">
                                </div>
                                <div class="cab-centro">
                                    SECRETARIA DE ESTADO DA SEGURANÇA PÚBLICA<br>
                                    PROGRAMA PRUMOS<br>
                                    CENTRO DE ATENDIMENTO PSICOSSOCIAL<br>
                                    CURITIBA - JARDIM SOCIAL
                                </div>
                                <div class="logo-box">
                                    <img src="${srcLogoPrumos}" alt="Logo Programa PRUMOS">
                                </div>
                            </div>

                            <div class="titulo-doc">${tituloHtml}</div>

                            <p class="corpo-doc">${escaparHtml(corpoTxt)}</p>

                            <p class="data-doc">Curitiba, ${escaparHtml(dataDocAtual || hojeExtenso)}.</p>
                        </div>

                        <div class="rodape-bloco">
                            <div class="assinatura-doc">
                                <b>${escaparHtml(nomeProfInicial)}</b><br>
                                ${linhaCargoRegistroHtml}PRUMOS - CAP Jardim Social
                            </div>
                            <div class="linha-rodape">
                                Av. Edgard Stellfeld, 1674, Jardim Social, Curitiba/PR – CEP 82530-000<br>
                                E-mail: capctba.jardimsocial@sesp.pr.gov.br – Fone: (41) 3363-3699
                            </div>
                        </div>
                    </div>
                    <script>
                        (function() {
                            const imgs = Array.from(document.images || []);
                            let disparou = false;
                            const imprimir = () => {
                                if (disparou) return;
                                disparou = true;
                                window.print();
                            };
                            if (imgs.length === 0 || imgs.every(img => img.complete)) {
                                window.onload = imprimir;
                                setTimeout(imprimir, 250);
                            } else {
                                let pendentes = imgs.length;
                                const checar = () => {
                                    pendentes--;
                                    if (pendentes <= 0) setTimeout(imprimir, 100);
                                };
                                imgs.forEach(img => {
                                    if (img.complete) checar();
                                    else {
                                        img.onload = checar;
                                        img.onerror = checar;
                                    }
                                });
                                setTimeout(imprimir, 2000);
                            }
                        })();
                    <\/script>
                </body></html>
            `);
                w.document.close();
            };
        }

        function abrirModalPaciente(ag) {
            const existente = document.getElementById('gsus-modal-overlay');
            if (existente) existente.remove();

            const formatarProcedimentoExibicao = (procStr) => {
                return String(procStr || '')
                    .trim()
                    .replace(/(\d)([A-Za-zÀ-ÿ])/g, '$1 $2')
                    .replace(/\s{2,}/g, ' ');
            };
            const procedimentoFormatadoModal = formatarProcedimentoExibicao(ag.procedimento);

            const overlay = document.createElement('div');
            overlay.id = 'gsus-modal-overlay';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55);
                z-index: 100000; display: flex; align-items: center; justify-content: center;
                padding: 10px; box-sizing: border-box;
            `;

            const modal = document.createElement('div');
            modal.style.cssText = `
                background: #fff; border-radius: 10px; width: 500px; max-width: 96%;
                max-height: 92vh; display: flex; flex-direction: column; overflow: hidden;
                box-shadow: 0 14px 36px rgba(0,0,0,0.3);
                font-family: 'Segoe UI', Arial, sans-serif;
            `;

            const admitido = isPresencaConfirmada(ag);
            const estiloBtnGrid = (bg) => `
                padding: 9px 8px; background: ${bg}; color: #fff; border: none;
                border-radius: 6px; cursor: pointer; font-weight: 700; font-size: 12px;
                display: flex; align-items: center; justify-content: center; gap: 5px;
                text-align: center; line-height: 1.25;
            `;

            const botaoAdmissaoHtml = admitido
            ? `<button id="acao-cancelar-admissao" style="${estiloBtnGrid('#d35400')}">
                       ↩️ Tirar Presença
                   </button>`
                : `<button id="acao-admitir" style="${estiloBtnGrid('#165C9F')}">
                       📋 Registrar Presença
                   </button>`;

            modal.innerHTML = `
                <!-- Cabeçalho Fixo -->
                <div style="display:flex; justify-content:space-between; align-items:flex-start; padding:13px 16px 10px; border-bottom:1px solid #e2e8f0; background:#f8fafc; flex-shrink:0;">
                    <div style="min-width:0; padding-right:8px;">
                        <div class="gsus-censurar" style="font-size:14.5px; font-weight:700; color:#165C9F; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${ag.nome}</div>
                        <div style="font-size:11.5px; color:#475569; margin-top:2px; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                            <span>Pront: <b class="gsus-censurar">${ag.prontuario}</b></span>
                            <span>•</span>
                            <span>📅 ${ag.dataHora}</span>
                            <span style="background:#e2e8f0; color:#1e293b; padding:1px 6px; border-radius:4px; font-weight:600; font-size:11px;">
                                ${ag.situacao}${ag.motivo ? ` (${ag.motivo})` : ''}
                            </span>
                        </div>
                    </div>
                    <button id="fechar-modal" style="border:none; background:#e2e8f0; border-radius:50%; width:26px; height:26px; font-size:14px; cursor:pointer; color:#475569; flex-shrink:0;">✕</button>
                </div>

                <!-- Corpo com scroll automático se necessário -->
                <div style="padding:12px 16px 15px; overflow-y:auto; flex:1;">
                    <div style="font-size:11.5px; color:#475569; margin-bottom:8px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${procedimentoFormatadoModal.replace(/"/g, '&quot;')}">
                        <b>Procedimento:</b> ${procedimentoFormatadoModal}
                    </div>

                    <!-- Quadro 1: Dados Funcionais -->
                    <div id="box-info-funcional" style="margin-bottom:6px; padding:7px 10px; background:#f4f7fb; border-left:3px solid #165C9F; border-radius:5px; font-size:11.5px; color:#1f2d3d; line-height:1.35;">
                        <span style="color:#5d6d7e;">⏳ Consultando vínculo funcional...</span>
                    </div>

                    <!-- Quadro 2: Dados Pessoais (Nascimento/Idade, CPF, RG, Telefone e Endereço) -->
                    <div id="box-info-pessoal" style="margin-bottom:11px; padding:7px 10px; background:#f0fdf4; border-left:3px solid #0e6251; border-radius:5px; font-size:11.5px; color:#1f2d3d; line-height:1.4;">
                        <span style="color:#5d6d7e;">⏳ Consultando nascimento, CPF, RG, telefone e endereço...</span>
                    </div>

                    <!-- Visão Principal: Botões compactos em 2 colunas -->
                    <div id="box-botoes-principais">
                        <button id="acao-evolucao-rapida" style="width:100%; padding:11px; margin-bottom:7px; background:#0e6251; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:700; font-size:13.5px; box-shadow: 0 2px 6px rgba(14,98,81,0.22);">
                            ⚡ Evolução Rápida (Na Tela Inicial)
                        </button>
                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:7px;">
                            ${botaoAdmissaoHtml}
                            <button id="acao-lancar-falta" style="${estiloBtnGrid('#b03a2e')}">
                                🚫 Lançar Falta
                            </button>
                            <button id="acao-lista-espera" style="${estiloBtnGrid('#117864')}">
                                📋 Lista de Espera
                            </button>
                            <button id="acao-questionario-trauma" style="${estiloBtnGrid('#0f3d6e')}">
                                🛡️ Pós-Trauma
                            </button>
                            <button id="acao-transferir" style="${estiloBtnGrid('#7d3c98')}">
                                🔁 Transferir (Arrastar)
                            </button>
                            <button id="acao-cancelar" style="${estiloBtnGrid('#64748b')}">
                                ❌ Cancelar Agend.
                            </button>
                        </div>
                    </div>

                    <!-- Sub-tela de Ação Extra (substitui os botões ao abrir para não espichar o modal) -->
                    <div id="box-acao-extra" style="display:none; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:11px 12px;"></div>
                </div>
            `;

            const boxPrincipais = modal.querySelector('#box-botoes-principais');
            const boxExtra = modal.querySelector('#box-acao-extra');

            const abrirSubTelaExtra = (tituloCor, tituloTexto, conteudoHtml) => {
                boxPrincipais.style.display = 'none';
                boxExtra.style.display = 'block';
                boxExtra.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:9px; padding-bottom:6px; border-bottom:1px solid #e2e8f0;">
                        <span style="font-size:12.5px; font-weight:700; color:${tituloCor};">${tituloTexto}</span>
                        <button type="button" id="btn-voltar-acoes-modal" style="padding:3px 9px; background:#e2e8f0; color:#334155; border:none; border-radius:4px; font-size:11.5px; font-weight:700; cursor:pointer;">
                            ← Voltar
                        </button>
                    </div>
                    <div id="miolo-acao-extra">${conteudoHtml}</div>
                `;
                boxExtra.querySelector('#btn-voltar-acoes-modal').onclick = () => {
                    boxExtra.style.display = 'none';
                    boxPrincipais.style.display = 'block';
                };
                return boxExtra.querySelector('#miolo-acao-extra');
            };

            const prontLimpoModal = String(ag.prontuario || '').replace(/\D/g, '');

// Carrega Quadro 1 (Dados Funcionais — Unificado: Cache + Ficha Obrigatória + Portal PR)
            (async () => {
                const boxFunc = modal.querySelector('#box-info-funcional');
                if (!boxFunc) return;

                const URLS_SIMBOLOS_FORCAS = {
                    CBPR:  'https://raw.githubusercontent.com/rafaelprumos/SIMBOLOS/main/CBPR.png',
                    PCPPR: 'https://raw.githubusercontent.com/rafaelprumos/SIMBOLOS/main/PCPPR.png',
                    PCPR:  'https://raw.githubusercontent.com/rafaelprumos/SIMBOLOS/main/PCPR.png',
                    PMPR:  'https://raw.githubusercontent.com/rafaelprumos/SIMBOLOS/main/PMPR.png',
                    PPPR:  'https://raw.githubusercontent.com/rafaelprumos/SIMBOLOS/main/PPPR.png',
                    QPPE:  'https://raw.githubusercontent.com/rafaelprumos/SIMBOLOS/main/QPPE.png'
                };

                if (!window.__gsusCacheSimbolosForcas) {
                    window.__gsusCacheSimbolosForcas = {};
                }

                const identificarChaveSimboloForca = (forcaStr, cargoStr) => {
                    const txtForca = String(forcaStr || '')
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .toUpperCase();
                    const txtCompleto = `${txtForca} ${String(cargoStr || '')}`
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .toUpperCase();

                    if (/\bCBPR\b|\bCBMPR\b|\bQOBM\b|\bQPBM\b|BOMBEIR/.test(txtForca)) return 'CBPR';
                    if (/\bPCPPR\b|\bPCIPR\b|\bQPPO\b|CIENTIFIC|PERICIA\s+OFICIAL/.test(txtForca)) return 'PCPPR';
                    if (/\bPCPR\b|\bQPPC\b|POLICIA\s+CIVIL/.test(txtForca)) return 'PCPR';
                    if (/\bPMPR\b|\bQOPM\b|\bQPPM\b|\bQPMG\b|POLICIA\s+MILITAR/.test(txtForca)) return 'PMPR';
                    if (/\bPPPR\b|\bQPPP\b|\bDEPEN\b|\bDEPPEN\b|POLICIA\s+PENAL|PENITENCIARI/.test(txtForca)) return 'PPPR';
                    if (/\bQPPE\b|PODER\s+EXECUTIVO|QUADRO\s+GERAL/.test(txtForca)) return 'QPPE';

                    if (/\bCBPR\b|\bCBMPR\b|\bQOBM\b|\bQPBM\b|BOMBEIR/.test(txtCompleto)) return 'CBPR';
                    if (/\bPCPPR\b|\bQPPO\b|CIENTIFIC|PERITO\s+OFICIAL|AUXILIAR\s+DE\s+PERICIA|NECROTOMISTA/.test(txtCompleto)) return 'PCPPR';
                    if (/\bPCPR\b|\bQPPC\b|POLICIA\s+CIVIL|POLICIA\s+JUDICIARIA|DELEGAD|ESCRIVA|INVESTIGADOR|PAPILOSCOPISTA/.test(txtCompleto)) return 'PCPR';
                    if (/\bPMPR\b|\bQOPM\b|\bQPPM\b|POLICIA\s+MILITAR/.test(txtCompleto)) return 'PMPR';
                    if (/\bPPPR\b|\bQPPP\b|POLICIA\s+PENAL|AGENTE\s+PENITENCIARI/.test(txtCompleto)) return 'PPPR';
                    if (/\bQPPE\b|AGENTE\s+DE\s+EXECUCAO|AGENTE\s+PROFISSIONAL|AGENTE\s+DE\s+APOIO/.test(txtCompleto)) return 'QPPE';

                    return null;
                };

                const obterSimboloBase64OuUrl = (chave) => new Promise((resolve) => {
                    const url = URLS_SIMBOLOS_FORCAS[chave];
                    if (!url) { resolve(''); return; }
                    if (window.__gsusCacheSimbolosForcas[chave]) {
                        resolve(window.__gsusCacheSimbolosForcas[chave]);
                        return;
                    }
                    if (typeof GM_xmlhttpRequest !== 'function') {
                        resolve(url);
                        return;
                    }
                    try {
                        GM_xmlhttpRequest({
                            method: 'GET',
                            url,
                            responseType: 'blob',
                            onload: (res) => {
                                if (res.status >= 200 && res.status < 300 && res.response) {
                                    const reader = new FileReader();
                                    reader.onloadend = () => {
                                        const b64 = reader.result || url;
                                        window.__gsusCacheSimbolosForcas[chave] = b64;
                                        resolve(b64);
                                    };
                                    reader.onerror = () => resolve(url);
                                    reader.readAsDataURL(res.response);
                                } else {
                                    resolve(url);
                                }
                            },
                            onerror: () => resolve(url),
                            ontimeout: () => resolve(url)
                        });
                    } catch (_) {
                        resolve(url);
                    }
                });

                const calcAnosDataBR_ = (dataStr) => {
                    const m = String(dataStr || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
                    if (!m) return '';
                    const dia = parseInt(m[1], 10);
                    const mes = parseInt(m[2], 10) - 1;
                    const ano = parseInt(m[3], 10);
                    const hoje = new Date();
                    let anos = hoje.getFullYear() - ano;
                    if (hoje.getMonth() < mes || (hoje.getMonth() === mes && hoje.getDate() < dia)) {
                        anos--;
                    }
                    return anos >= 0 ? String(anos) : '';
                };

                const lerCacheLocalModal_ = (prontLimpo) => {
                    let vincSalvo = null;
                    let admSalvo = null;
                    try { vincSalvo = JSON.parse(localStorage.getItem(`gsus_vinculo_servidor_${prontLimpo}`) || 'null'); } catch (_) {}
                    try { admSalvo = JSON.parse(localStorage.getItem(`gsus_admissao_servidor_${prontLimpo}`) || 'null'); } catch (_) {}

                    if (vincSalvo && vincSalvo.dependente) {
                        return vincSalvo;
                    }

                    const base = (vincSalvo && (vincSalvo.forca || vincSalvo.cargo))
                        ? { ...vincSalvo }
                        : ((admSalvo && (admSalvo.forca || admSalvo.cargo || admSalvo.dataInicio)) ? { ...admSalvo } : null);

                    if (base) {
                        if (!base.forca && admSalvo?.forca) base.forca = admSalvo.forca;
                        if (!base.cargo && admSalvo?.cargo) base.cargo = admSalvo.cargo;
                        if (base.anos === undefined || base.anos === null || base.anos === '') {
                            const anosAdm = admSalvo?.anos ?? calcAnosDataBR_(admSalvo?.dataInicio || base.dataInicio);
                            if (anosAdm !== undefined && anosAdm !== null && anosAdm !== '') {
                                base.anos = anosAdm;
                            }
                        }
                        return base;
                    }

                    const tipoProt = localStorage.getItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`);
                    if (tipoProt === 'dependente' || tipoProt === '358' || tipoProt === '363') {
                        try {
                            const bkp = JSON.parse(localStorage.getItem(`gsus_backup_campos_prot_${prontLimpo}`) || 'null');
                            const inst = bkp?.campos?.['instituicao do titular do dependente']?.valor || '';
                            const grau = bkp?.campos?.['grau de dependencia']?.valor || '';
                            const forcaTit = mapearForcaTexto_(inst);
                            if (forcaTit || grau) {
                                return { dependente: true, forca: forcaTit, instituicaoTitular: inst || forcaTit, grauDependencia: grau };
                            }
                        } catch (_) {}
                    }
                    return null;
                };

                const consultarDadosFuncionaisUnificado = async (prontLimpo, forcarNovaBusca = false) => {
                    if (!prontLimpo) return null;

                    if (forcarNovaBusca) {
                        localStorage.removeItem(`gsus_admissao_servidor_${prontLimpo}`);
                        localStorage.removeItem(`gsus_vinculo_servidor_${prontLimpo}`);
                        localStorage.removeItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`);
                    } else {
                        const emCache = lerCacheLocalModal_(prontLimpo);
                        if (emCache) {
                            const semAnos = !emCache.dependente && !temValorAnos_(emCache.anos);
                            const chaveTentouSessao = `gsus_tentou_anos_${prontLimpo}`;
                            if (semAnos && !sessionStorage.getItem(chaveTentouSessao)) {
                                sessionStorage.setItem(chaveTentouSessao, '1');
                                if (typeof resolverTempoServicoServidor === 'function') {
                                    const resTempo = await comTimeout_(resolverTempoServicoServidor(prontLimpo, ag.nome, true, false), 12000, null);
                                    if (resTempo && temValorAnos_(resTempo.anos)) {
                                        emCache.anos = resTempo.anos;
                                        if (!emCache.cargo && resTempo.cargo) emCache.cargo = resTempo.cargo;
                                        if (!emCache.forca && resTempo.forca) emCache.forca = resTempo.forca;
                                    }
                                }
                                if (!temValorAnos_(emCache.anos)) {
                                    const resPdf = await comTimeout_(consultarFichaObrigatoriaGSUS_(prontLimpo, ag.nome, 'servidor', false), 12000, null);
                                    if (resPdf && !resPdf.dependente && temValorAnos_(resPdf.anos)) {
                                        emCache.anos = resPdf.anos;
                                    }
                                }
                                if (temValorAnos_(emCache.anos)) {
                                    salvarResultadoIdentificacao_(prontLimpo, emCache);
                                    if (typeof desenharGradeComCache === 'function') desenharGradeComCache();
                                }
                            }
                            return emCache;
                        }
                    }

                    const res = await investigarVinculoCompletoPaciente_(prontLimpo, ag.nome, forcarNovaBusca, null, false);
                    if (res?.precisaAutorizacao) return res;
                    if (res) {
                        salvarResultadoIdentificacao_(prontLimpo, res);
                        if (typeof desenharGradeComCache === 'function') desenharGradeComCache();
                    }
                    return res;
                };

                const seletorManualInlineHtml = `
                    <select id="sel-ajuste-func-modal" title="Definir órgão/vínculo manualmente" style="padding:2px 5px; border:1px solid #cbd5e1; border-radius:4px; font-size:10.5px; background:#fff; color:#334155; cursor:pointer;">
                        <option value="">✏️ Ajustar...</option>
                        <option value="SERV_PMPR">Serv. PMPR</option>
                        <option value="DEP_PMPR">Dep. PMPR</option>
                        <option value="SERV_PCPR">Serv. PCPR</option>
                        <option value="DEP_PCPR">Dep. PCPR</option>
                        <option value="SERV_CBMPR">Serv. CBMPR</option>
                        <option value="DEP_CBMPR">Dep. CBMPR</option>
                        <option value="SERV_DEPPEN">Serv. DEPPEN</option>
                        <option value="DEP_DEPPEN">Dep. DEPPEN</option>
                        <option value="SERV_PCP">Serv. PCP</option>
                        <option value="DEP_PCP">Dep. PCP</option>
                        <option value="SERV_QPPE">Serv. QPPE</option>
                        <option value="DEP_QPPE">Dep. QPPE</option>
                        <option value="SERV_OUTROS">Outros Órgãos</option>
                        <option value="DEP_OUTROS">Dep. Outros</option>
                    </select>
                `;

                const renderizarBoxFuncional = async (dados, prontLimpo) => {
                    if (!document.body.contains(boxFunc)) return;

                    const isDep = Boolean(dados?.dependente) ||
                        localStorage.getItem(`gsus_tipo_protocolo_paciente_${prontLimpo}`) === 'dependente';

                    if (dados?.precisaAutorizacao) {
                        boxFunc.style.background = '#fffbeb';
                        boxFunc.style.borderLeftColor = '#d97706';
                        boxFunc.innerHTML = `
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                                <span style="color:#92400e;">🔒 Prontuário exige justificativa de acesso no GSUS.</span>
                                <div style="display:flex; align-items:center; gap:5px;">
                                    <button id="btn-liberar-pront-modal" type="button" style="padding:2px 7px; background:#fef3c7; color:#92400e; border:1px solid #fcd34d; border-radius:4px; font-size:10.5px; font-weight:700; cursor:pointer;">🔓 Liberar</button>
                                    ${seletorManualInlineHtml}
                                    <button id="btn-recarregar-func" type="button" title="Tentar novamente" style="border:none; background:none; cursor:pointer; font-size:12px; padding:0;">🔄</button>
                                </div>
                            </div>
                        `;
                    } else if (isDep) {
                        const orgaoTit = dados?.forca || dados?.instituicaoTitular || 'Não informado';
                        const grauDep = dados?.grauDependencia || '';
                        const chaveSimbolo = identificarChaveSimboloForca(orgaoTit, '');
                        const srcSimbolo = chaveSimbolo ? await obterSimboloBase64OuUrl(chaveSimbolo) : '';
                        if (!document.body.contains(boxFunc)) return;

                        const htmlSimbolo = srcSimbolo
                            ? `<div style="width:36px; height:36px; flex-shrink:0; display:flex; align-items:center; justify-content:center; margin-right:2px;">
                                   <img src="${srcSimbolo}" alt="${chaveSimbolo}" style="max-width:36px; max-height:36px; width:auto; height:auto; object-fit:contain; display:block;" onerror="this.parentElement.style.display='none'">
                               </div>`
                            : '';

                        boxFunc.style.background = '#f5f3ff';
                        boxFunc.style.borderLeftColor = '#7c3aed';
                        boxFunc.innerHTML = `
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                ${htmlSimbolo}
                                <div style="min-width:0; flex:1;">
                                    <div><b>Vínculo:</b> Dependente &nbsp;•&nbsp; <b>Órgão Titular:</b> ${orgaoTit}</div>
                                    ${grauDep ? `<div style="margin-top:2px;"><b>Parentesco:</b> ${grauDep}</div>` : ''}
                                </div>
                                <div style="display:flex; align-items:center; gap:5px; flex-shrink:0; align-self:flex-start;">
                                    ${seletorManualInlineHtml}
                                    <button id="btn-recarregar-func" type="button" title="Reconsultar vínculo funcional" style="border:none; background:none; cursor:pointer; font-size:12px; padding:0;">🔄</button>
                                </div>
                            </div>
                        `;
                    } else if (dados && (dados.forca || dados.cargo || (dados.anos !== undefined && dados.anos !== null && dados.anos !== ''))) {
                        const partes = [];
                        if (dados.forca) partes.push(`<b>Órgão:</b> ${dados.forca}`);
                        if (dados.anos !== undefined && dados.anos !== null && dados.anos !== '') {
                            partes.push(`<b>Tempo:</b> ${dados.anos} anos`);
                        }
                        const linha1 = partes.join(' &nbsp;•&nbsp; ');
                        const linha2 = dados.cargo ? `<div style="margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${String(dados.cargo).replace(/"/g, '&quot;')}"><b>Cargo:</b> ${dados.cargo}</div>` : '';

                        const chaveSimbolo = identificarChaveSimboloForca(dados.forca, dados.cargo);
                        const srcSimbolo = chaveSimbolo ? await obterSimboloBase64OuUrl(chaveSimbolo) : '';
                        if (!document.body.contains(boxFunc)) return;

                        const htmlSimbolo = srcSimbolo
                            ? `<div style="width:36px; height:36px; flex-shrink:0; display:flex; align-items:center; justify-content:center; margin-right:2px;">
                                   <img src="${srcSimbolo}" alt="${chaveSimbolo}" style="max-width:36px; max-height:36px; width:auto; height:auto; object-fit:contain; display:block;" onerror="this.parentElement.style.display='none'">
                               </div>`
                            : '';

                        boxFunc.style.background = '#f4f7fb';
                        boxFunc.style.borderLeftColor = '#165C9F';
                        boxFunc.innerHTML = `
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                ${htmlSimbolo}
                                <div style="min-width:0; flex:1;">
                                    ${linha1 ? `<div>${linha1}</div>` : ''}
                                    ${linha2}
                                </div>
                                <div style="display:flex; align-items:center; gap:5px; flex-shrink:0; align-self:flex-start;">
                                    ${seletorManualInlineHtml}
                                    <button id="btn-recarregar-func" type="button" title="Reconsultar dados funcionais" style="border:none; background:none; cursor:pointer; font-size:12px; padding:0;">🔄</button>
                                </div>
                            </div>
                        `;
                    } else {
                        boxFunc.style.background = '#f8f9fa';
                        boxFunc.style.borderLeftColor = '#95a5a6';
                        boxFunc.innerHTML = `
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                                <span style="color:#5d6d7e;">ℹ️ Vínculo não localizado.</span>
                                <div style="display:flex; align-items:center; gap:5px;">
                                    ${seletorManualInlineHtml}
                                    <button id="btn-recarregar-func" type="button" title="Buscar novamente nas Fichas e Portal" style="border:none; background:none; cursor:pointer; font-size:12px; padding:0;">🔄</button>
                                </div>
                            </div>
                        `;
                    }

                    const btnLib = boxFunc.querySelector('#btn-liberar-pront-modal');
                    if (btnLib) {
                        btnLib.onclick = () => {
                            if (typeof irParaPesquisarProntuarioComJustificativa === 'function') {
                                irParaPesquisarProntuarioComJustificativa(prontLimpo);
                            } else {
                                window.open(`/gsus-integrado/pesquisarProntuario.do?action=carregarInterfacePesquisarProntuario&codPaciente=${prontLimpo}`, '_blank');
                            }
                        };
                    }

                    const selManual = boxFunc.querySelector('#sel-ajuste-func-modal');
                    if (selManual) {
                        selManual.onchange = async () => {
                            if (!selManual.value) return;
                            aplicarClassificacaoManualOrgao_(prontLimpo, selManual.value);
                            if (typeof desenharGradeComCache === 'function') desenharGradeComCache();
                            const atualizado = lerCacheLocalModal_(prontLimpo);
                            await renderizarBoxFuncional(atualizado, prontLimpo);
                        };
                    }

                    const btnRec = boxFunc.querySelector('#btn-recarregar-func');
                    if (btnRec) {
                        btnRec.onclick = async () => {
                            boxFunc.innerHTML = `<span style="color:#5d6d7e;">⏳ Reconsultando Fichas Obrigatórias e Portal...</span>`;
                            const novoRes = await consultarDadosFuncionaisUnificado(prontLimpo, true);
                            await renderizarBoxFuncional(novoRes, prontLimpo);
                        };
                    }
                };

                try {
                    const resFunc = await consultarDadosFuncionaisUnificado(prontLimpoModal, false);
                    await renderizarBoxFuncional(resFunc, prontLimpoModal);
                } catch (e) {
                    if (document.body.contains(boxFunc)) boxFunc.remove();
                }
            })();

            // Carrega Quadro 2 (Nascimento + Idade, CPF, RG, Telefone, Endereço Completo + Edição Direta)
            const carregarQuadroPessoal = async (forcarAtualizacao = false) => {
                const boxPessoal = modal.querySelector('#box-info-pessoal');
                if (!boxPessoal) return;

                const calcularIdadeBR = (dataBR) => {
                    const m = String(dataBR || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
                    if (!m) return '';
                    const dia = parseInt(m[1], 10);
                    const mes = parseInt(m[2], 10) - 1;
                    const ano = parseInt(m[3], 10);
                    const hoje = new Date();
                    let idade = hoje.getFullYear() - ano;
                    const mesDiff = hoje.getMonth() - mes;
                    if (mesDiff < 0 || (mesDiff === 0 && hoje.getDate() < dia)) {
                        idade--;
                    }
                    return idade >= 0 ? `${idade} anos` : '';
                };

                try {
                    if (forcarAtualizacao && prontLimpoModal) {
                        try {
                            localStorage.removeItem(`gsus_docs_pessoais_v2_${prontLimpoModal}`);
                            localStorage.removeItem(`gsus_docs_pessoais_${prontLimpoModal}`);
                        } catch (e) {}
                    }

                    const docs = (typeof obterDocumentosPessoaisPacienteGSUS === 'function' && prontLimpoModal)
                    ? await obterDocumentosPessoaisPacienteGSUS(prontLimpoModal, true)
                    : {};
                    if (!document.body.contains(boxPessoal)) return;

                    const cpf = docs?.cpf || '—';
                    const rg = docs?.rg || '—';
                    const tel = docs?.telefone || '—';
                    const nasc = docs?.dataNascimento || '';
                    const idadeCalc = calcularIdadeBR(nasc);
                    const nascComIdade = nasc ? `${nasc}${idadeCalc ? ` (${idadeCalc})` : ''}` : '—';

                    const enderecoTxt = docs?.enderecoCompleto ||
                          [docs?.logradouro, docs?.bairro, docs?.cidade].filter(Boolean).join(' — ') ||
                          '—';

                    const formatarTelefonesComWhats = (telRaw) => {
                        if (!telRaw || telRaw === '—') return '<span class="gsus-censurar">—</span>';
                        return String(telRaw).split('/').map(parte => {
                            const txt = parte.trim();
                            if (!txt) return '';
                            let digitos = txt.replace(/\D/g, '').replace(/^0+/, '');
                            if (digitos.length === 8 || digitos.length === 9) {
                                digitos = '41' + digitos;
                            }
                            if (digitos.length >= 10 && !digitos.startsWith('55')) {
                                digitos = '55' + digitos;
                            }
                            if (digitos.length >= 12) {
                                return `
                                    <span style="display:inline-flex; align-items:center; gap:5px;">
                                        <span class="gsus-censurar">${txt}</span>
                                        <span role="button" tabindex="0" class="btn-gsus-whats" data-whats="${digitos}"
                                           title="Abrir conversa no WhatsApp Web (${txt})"
                                           style="display:inline-flex; align-items:center; justify-content:center; width:19px; height:19px; background:#25D366; color:#fff; border-radius:50%; box-shadow:0 1px 2px rgba(0,0,0,0.2); flex-shrink:0; cursor:pointer;">
                                            <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" style="pointer-events:none;">
                                                <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824z"/>
                                                <path d="M12 2C6.486 2 2 6.486 2 12c0 1.825.494 3.535 1.352 5.008L2 22l5.132-1.346A9.946 9.946 0 0 0 12 22c5.514 0 10-4.486 10-10S17.514 2 12 2zm0 18.2c-1.571 0-3.04-.445-4.294-1.213l-.308-.188-3.045.799.813-2.969-.2-.319A8.158 8.158 0 0 1 3.8 12c0-4.521 3.679-8.2 8.2-8.2 4.521 0 8.2 3.679 8.2 8.2 0 4.521-3.679 8.2-8.2 8.2z"/>
                                            </svg>
                                        </span>
                                    </span>
                                `;
                            }
                            return `<span class="gsus-censurar">${txt}</span>`;
                        }).filter(Boolean).join(' &nbsp;/&nbsp; ');
                    };

                    const telsSeparados = String(tel || '').split('/').map(s => s.trim()).filter(Boolean);
                    const celInicial = telsSeparados.find(t => t.replace(/\D/g, '').length >= 11) || (telsSeparados[0] === '—' ? '' : (telsSeparados[0] || ''));
                    const fixoInicial = telsSeparados.find(t => t !== celInicial && t !== '—') || '';

                    boxPessoal.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                            <div style="min-width:0; flex:1;">
                                <div style="display:flex; flex-wrap:wrap; gap:3px 9px;">
                                    <span><b>Nasc.:</b> <span class="gsus-censurar">${nascComIdade}</span></span>
                                    <span>•</span>
                                    <span><b>CPF:</b> <span class="gsus-censurar">${cpf}</span></span>
                                    <span>•</span>
                                    <span><b>RG:</b> <span class="gsus-censurar">${rg}</span></span>
                                </div>
                                <div style="margin-top:3px; display:flex; align-items:center; flex-wrap:wrap; gap:5px;">
                                    <b>Tel:</b> ${formatarTelefonesComWhats(tel)}
                                </div>
                                <div style="margin-top:2px; line-height:1.3;" title="${enderecoTxt.replace(/"/g, '&quot;')}">
                                    <b>Endereço:</b> <span class="gsus-censurar">${enderecoTxt}</span>
                                </div>
                            </div>
                            <div style="display:flex; flex-direction:column; gap:4px; flex-shrink:0;">
                                <button type="button" id="btn-editar-cadastro-modal" title="Editar dados cadastrais no GSUS"
                                    style="border:1px solid #86efac; background:#dcfce7; color:#14532d; border-radius:5px; padding:3px 7px; font-size:11px; font-weight:700; cursor:pointer;">
                                    ✏️ Editar
                                </button>
                                <button type="button" id="btn-decl-manual-modal" title="Gerar declaração manual (sem enviar ao GSUS)"
                                    style="border:1px solid #fde68a; background:#fef3c7; color:#92400e; border-radius:5px; padding:3px 7px; font-size:11px; font-weight:700; cursor:pointer;">
                                    📄 Declaração
                                </button>
                            </div>
                        </div>
                    `;

                    boxPessoal.onclick = (ev) => {
                        const btnDecl = ev.target.closest('#btn-decl-manual-modal');
                        if (btnDecl) {
                            ev.preventDefault();
                            ev.stopPropagation();
                            abrirModalDeclaracaoManualLocal(ag, docs);
                            return;
                        }
                        const btnEdit = ev.target.closest('#btn-editar-cadastro-modal');
                        if (btnEdit) {
                            ev.preventDefault();
                            ev.stopPropagation();

                            const estiloInp = 'width:100%; box-sizing:border-box; padding:5px 7px; border:1px solid #cbd5e1; border-radius:4px; font-size:11.5px; background:#fff;';
                            const estiloLbl = 'display:block; font-size:10.5px; font-weight:700; color:#334155; margin-bottom:2px;';

                            const logradouroSemCompl = String(docs?.logradouro || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
                            const matchLogrNum = logradouroSemCompl.match(/^(.*?),\s*([^,\s]+)$/);
                            const ruaAtual = matchLogrNum ? matchLogrNum[1].trim() : logradouroSemCompl;
                            const numAtual = docs?.numero ?? (matchLogrNum ? matchLogrNum[2].trim() : '');
                            const complAtual = docs?.complemento ?? '';
                            const bairroAtual = String(docs?.bairro || '').trim();

                            const miolo = abrirSubTelaExtra('#0e6251', `✏️ Editar Cadastro — Pront. ${prontLimpoModal}`, `
                                <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px; margin-bottom:7px;">
                                    <div>
                                        <label style="${estiloLbl}">Data Nascimento</label>
                                        <input type="text" id="edit-nasc" value="${(nasc === '—' ? '' : nasc).replace(/"/g, '&quot;')}" placeholder="dd/mm/aaaa" style="${estiloInp}">
                                    </div>
                                    <div>
                                        <label style="${estiloLbl}">CPF</label>
                                        <input type="text" id="edit-cpf" value="${(cpf === '—' ? '' : cpf).replace(/"/g, '&quot;')}" style="${estiloInp}">
                                    </div>
                                    <div>
                                        <label style="${estiloLbl}">Celular</label>
                                        <input type="text" id="edit-cel" value="${celInicial.replace(/"/g, '&quot;')}" placeholder="(41)99999-9999" style="${estiloInp}">
                                    </div>
                                    <div>
                                        <label style="${estiloLbl}">Telefone Fixo</label>
                                        <input type="text" id="edit-fixo" value="${fixoInicial.replace(/"/g, '&quot;')}" placeholder="(41)3333-3333" style="${estiloInp}">
                                    </div>
                                </div>
                                <div style="margin-bottom:7px;">
                                    <label style="${estiloLbl}">Logradouro (Rua / Av.)</label>
                                    <input type="text" id="edit-logr" value="${ruaAtual.replace(/"/g, '&quot;')}" style="${estiloInp}">
                                </div>
                                <div style="display:grid; grid-template-columns:80px 1fr 1fr; gap:7px; margin-bottom:9px;">
                                    <div>
                                        <label style="${estiloLbl}">Número</label>
                                        <input type="text" id="edit-num" value="${String(numAtual).replace(/"/g, '&quot;')}" style="${estiloInp}">
                                    </div>
                                    <div>
                                        <label style="${estiloLbl}">Bairro</label>
                                        <input type="text" id="edit-bairro" value="${bairroAtual.replace(/"/g, '&quot;')}" style="${estiloInp}">
                                    </div>
                                    <div>
                                        <label style="${estiloLbl}">Complemento</label>
                                        <input type="text" id="edit-compl" value="${String(complAtual).replace(/"/g, '&quot;')}" style="${estiloInp}">
                                    </div>
                                </div>
                                <div id="status-edicao-painel" style="font-size:11px; color:#475569; margin-bottom:7px; min-height:14px;"></div>
                                <button type="button" id="btn-salvar-cadastro-gsus" style="width:100%; padding:8px; background:#0e6251; color:#fff; border:none; border-radius:5px; font-weight:700; font-size:12px; cursor:pointer;">
                                    💾 Salvar
                                </button>
                            `);

                            miolo.querySelector('#btn-salvar-cadastro-gsus').onclick = async () => {
                                const btnSalvar = miolo.querySelector('#btn-salvar-cadastro-gsus');
                                const statusEl = miolo.querySelector('#status-edicao-painel');
                                const payloadEdicao = {
                                    dataNascimento: miolo.querySelector('#edit-nasc').value.trim(),
                                    cpf: miolo.querySelector('#edit-cpf').value.trim(),
                                    telefoneCelular: miolo.querySelector('#edit-cel').value.trim(),
                                    foneResidencial: miolo.querySelector('#edit-fixo').value.trim(),
                                    logradouroResidencial: miolo.querySelector('#edit-logr').value.trim(),
                                    numeroLogradouroResidencial: miolo.querySelector('#edit-num').value.trim(),
                                    bairroResidencial: miolo.querySelector('#edit-bairro').value.trim(),
                                    complementoResidencial: miolo.querySelector('#edit-compl').value.trim()
                                };

                                btnSalvar.disabled = true;
                                btnSalvar.style.opacity = '0.7';
                                statusEl.style.color = '#0e6251';
                                statusEl.textContent = '⏳ Salvando diretamente no banco do GSUS...';

                                try {
                                    await salvarCadastroPacienteGSUS(prontLimpoModal, payloadEdicao);

                                    boxExtra.style.display = 'none';
                                    boxPrincipais.style.display = 'block';

                                    // Força buscar do GSUS de novo (sem mentir com cache local!)
                                    await carregarQuadroPessoal(true);

                                    const avisoPainel = document.createElement('div');
                                    avisoPainel.style.cssText = 'margin-top:5px; font-size:10.5px; padding:4px 6px; border-radius:4px; background:#dcfce7; color:#14532d; border:1px solid #86efac; font-weight:600;';
                                    avisoPainel.textContent = '✅ Cadastro alterado com sucesso no GSUS!';
                                    boxPessoal.appendChild(avisoPainel);
                                } catch (err) {
                                    btnSalvar.disabled = false;
                                    btnSalvar.style.opacity = '1';
                                    statusEl.style.color = '#b91c1c';
                                    statusEl.textContent = `❌ Erro no GSUS: ${err?.message || 'Não foi possível salvar.'}`;
                                }
                            };
                            return;
                        }

                        const btn = ev.target.closest('.btn-gsus-whats');
                        if (!btn) return;
                        ev.preventDefault();
                        ev.stopPropagation();

                        const num = String(btn.getAttribute('data-whats') || '').replace(/\D/g, '');
                        if (!num) return;

                        let enviouPonte = false;
                        try {
                            if (typeof GM_setValue === 'function' && typeof GM_getValue === 'function') {
                                const ping = Number(GM_getValue('gsus_whats_aba_ativa_ts', 0));
                                if (ping > 0 && (Date.now() - ping) < 8000) {
                                    GM_setValue('gsus_whats_comando', JSON.stringify({ phone: num, ts: Date.now() }));
                                    enviouPonte = true;
                                }
                            }
                        } catch (err) {
                            console.error('Erro ponte GM:', err);
                        }

                        if (enviouPonte) {
                            const toast = document.createElement('div');
                            toast.textContent = `📲 Comando enviado ao WhatsApp Web (+${num})! Verifique a aba do WhatsApp.`;
                            toast.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:2147483647;background:#128C7E;color:#fff;padding:12px 18px;border-radius:8px;font-weight:bold;font-size:13px;box-shadow:0 6px 20px rgba(0,0,0,0.4);';
                            document.body.appendChild(toast);
                            setTimeout(() => toast.remove(), 3500);
                        } else {
                            const w = window.open(`https://web.whatsapp.com/send?phone=${num}`, 'gsus_whatsapp_web');
                            if (w) {
                                try { w.focus(); } catch (e) {}
                            } else {
                                alert('Pop-up bloqueado pelo Firefox! Libere pop-ups para gsus.pr.gov.br no ícone à esquerda da barra de endereços.');
                            }
                        }
                    };
                } catch (e) {
                    if (document.body.contains(boxPessoal)) {
                        boxPessoal.innerHTML = `<span style="color:#64748b;">ℹ️ Não foi possível carregar os dados cadastrais.</span>`;
                    }
                }
            };

            carregarQuadroPessoal(false);

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
            modal.querySelector('#fechar-modal').onclick = () => overlay.remove();
            modal.querySelector('#acao-evolucao-rapida').onclick = () => {
                overlay.remove();
                abrirCentralEvolucaoRapida(ag);
            };

            modal.querySelector('#acao-lista-espera').onclick = () => {
                overlay.remove();
                abrirModalEnviarListaEspera(ag);
            };

            modal.querySelector('#acao-questionario-trauma').onclick = () => {
                overlay.remove();
                abrirModalQuestionarioTrauma(ag);
            };

            const btnAdmitir = modal.querySelector('#acao-admitir');
            if (btnAdmitir) {
                btnAdmitir.onclick = () => irParaAdmissao(ag.prontuario, ag.codAgendamento);
            }

            const btnCancelarAdm = modal.querySelector('#acao-cancelar-admissao');
            if (btnCancelarAdm) {
                btnCancelarAdm.onclick = () => {
                    const optionsAdmHtml = MOTIVOS_CANCELAMENTO_ADMISSAO
                    .map(m => `<option value="${m.value}">${m.text}</option>`)
                    .join('');

                    const miolo = abrirSubTelaExtra('#d35400', '↩️ Cancelar Admissão (Presença)', `
                        <select id="select-motivo-cancel-adm" style="width:100%; padding:7px; margin-bottom:8px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px; background:#fff;">
                            ${optionsAdmHtml}
                        </select>
                        <textarea id="obs-cancel-adm" rows="2" placeholder="Justificativa / Observação (opcional)..." style="width:100%; box-sizing:border-box; padding:7px; margin-bottom:8px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px;"></textarea>
                        <button id="btn-confirmar-cancel-adm" style="width:100%; padding:9px; background:#d35400; color:#fff; border:none; border-radius:5px; cursor:pointer; font-weight:bold; font-size:12px;">
                            ↩️ Confirmar Cancelamento da Admissão
                        </button>
                    `);

                    miolo.querySelector('#btn-confirmar-cancel-adm').onclick = async () => {
                        const codMotivo = miolo.querySelector('#select-motivo-cancel-adm').value;
                        const obs = miolo.querySelector('#obs-cancel-adm').value.trim();

                        miolo.innerHTML = `<div style="font-size:12px; color:#d35400; text-align:center; padding:12px;">⏳ Cancelando admissão no GSUS...</div>`;
                        try {
                            await cancelarAdmissaoNoGSUS(ag.codAgendamento, codMotivo, obs);
                            overlay.remove();
                            renderizarAgenda();
                        } catch (err) {
                            alert(`❌ Não foi possível cancelar a admissão:\n\n${err.message}`);
                            overlay.remove();
                        }
                    };
                };
            }

            modal.querySelector('#acao-lancar-falta').onclick = () => {
                const optionsFaltaHtml = MOTIVOS_NAO_REALIZADO
                .map(m => `<option value="${m.value}">${m.text}</option>`)
                .join('');

                const avisoAdmitidoHtml = admitido
                ? `<div style="background:#fef9e7; border:1px solid #f1c40f; color:#7d6608; padding:6px 8px; border-radius:4px; font-size:11px; margin-bottom:8px;">
                           ⚠️ Paciente com <b>Presença Confirmada</b>: a admissão será cancelada automaticamente antes de lançar a falta.
                       </div>`
                    : '';

                const miolo = abrirSubTelaExtra('#b03a2e', '🚫 Lançar Falta / Não Realizado', `
                    ${avisoAdmitidoHtml}
                    <select id="select-motivo-falta" style="width:100%; padding:7px; margin-bottom:9px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px; background:#fff;">
                        ${optionsFaltaHtml}
                    </select>
                    <button id="btn-confirmar-falta" style="width:100%; padding:9px; background:#b03a2e; color:#fff; border:none; border-radius:5px; cursor:pointer; font-weight:bold; font-size:12px;">
                        🚫 Confirmar Não Realizado / Falta
                    </button>
                `);

                miolo.querySelector('#btn-confirmar-falta').onclick = async () => {
                    const selFalta = miolo.querySelector('#select-motivo-falta');
                    const codMotivo = selFalta.value;
                    const textoMotivo = selFalta.options[selFalta.selectedIndex]?.text || '';

                    miolo.innerHTML = `
                        <div style="font-size:12px; color:#b03a2e; text-align:center; padding:12px;">
                            ⏳ ${admitido ? 'Cancelando admissão e registrando' : 'Registrando'} "${textoMotivo}" no GSUS...
                        </div>
                    `;

                    try {
                        await lancarFaltaNaoRealizadoNoGSUS(ag, codMotivo);
                        overlay.remove();
                        renderizarAgenda();
                    } catch (err) {
                        alert(`❌ Não foi possível concluir o registro:\n\n${err.message}`);
                        overlay.remove();
                        renderizarAgenda();
                    }
                };
            };

            modal.querySelector('#acao-transferir').onclick = () => {
                overlay.remove();
                iniciarTransferencia(ag);
            };

            modal.querySelector('#acao-cancelar').onclick = async () => {
                const miolo = abrirSubTelaExtra('#922b21', '❌ Cancelar Agendamento', `
                    <div style="font-size:12px; color:#555; text-align:center; padding:10px;">⏳ Carregando lista de motivos do GSUS...</div>
                `);

                try {
                    const dadosModal = await carregarDadosModalCancelamento(ag);
                    if (dadosModal.opcoes.length === 0) {
                        miolo.innerHTML = `<div style="font-size:12px; color:#c0392b;">Não foi possível carregar os motivos (verifique se este agendamento ainda pode ser cancelado).</div>`;
                        return;
                    }

                    const optionsHtml = dadosModal.opcoes
                    .map(o => `<option value="${o.value}">${o.text}</option>`)
                    .join('');

                    miolo.innerHTML = `
                        <select id="select-motivo-cancel" style="width:100%; padding:7px; margin-bottom:8px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px; background:#fff;">
                            ${optionsHtml}
                        </select>
                        <textarea id="obs-cancelamento" rows="2" placeholder="Observação / Descrição (se obrigatório)..." style="width:100%; box-sizing:border-box; padding:7px; margin-bottom:8px; border:1px solid #cbd5e1; border-radius:5px; font-size:12px;"></textarea>
                        <button id="btn-confirmar-cancelamento" style="width:100%; padding:9px; background:#922b21; color:#fff; border:none; border-radius:5px; cursor:pointer; font-weight:bold; font-size:12px;">
                            Confirmar Cancelamento
                        </button>
                    `;

                    miolo.querySelector('#btn-confirmar-cancelamento').onclick = async () => {
                        const valMotivo = miolo.querySelector('#select-motivo-cancel').value;
                        const textoObs = miolo.querySelector('#obs-cancelamento').value.trim();
                        if (!valMotivo) {
                            alert('Selecione um motivo para o cancelamento.');
                            return;
                        }
                        if (!confirm(`Confirma o cancelamento do agendamento de ${ag.nome} (${ag.dataHora})?`)) return;

                        miolo.innerHTML = `<div style="font-size:12px; color:#c0392b; text-align:center; padding:10px;">⏳ Cancelando agendamento no GSUS...</div>`;
                        try {
                            await enviarCancelamentoNoGSUS(dadosModal, valMotivo, textoObs);
                            overlay.remove();
                            alert('✅ Agendamento cancelado com sucesso!');
                            renderizarAgenda();
                        } catch (err) {
                            alert(`❌ Erro ao cancelar:\n\n${err.message}`);
                            overlay.remove();
                        }
                    };
                } catch (err) {
                    miolo.innerHTML = `<div style="font-size:12px; color:#c0392b;">Erro ao carregar tela de cancelamento.</div>`;
                }
            };
        }


        function getDiasDaSemanaAtual() {
            const dias = [];
            const nomesDias = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
            for (let i = 0; i < 5; i++) {
                const d = adicionarDias(inicioSemanaAtual, i);
                dias.push({ nome: nomesDias[i], dataBR: formatarDataBR(d), isHoje: formatarDataBR(d) === formatarDataBR(new Date()) });
            }
            return dias;
        }

        async function carregarProfissionaisDisponiveisNoMes(dataRef) {
            const { chaveMes, inicioBR, fimBR } = getIntervaloMes(dataRef);
            if (cacheProfissionaisPorMes.has(chaveMes)) {
                listaProfissionaisMesAtual = cacheProfissionaisPorMes.get(chaveMes);
                renderizarSeletorProfissional();
                return;
            }

            carregandoProfissionaisMes = true;
            renderizarSeletorProfissional();

            try {
                const registrosMes = await buscarAmostraProfissionaisDoMes(inicioBR, fimBR);

                const mapaUnicos = new Map();
                mapaUnicos.set(profissionalInicial.toUpperCase(), true);

                registrosSemanaCache.forEach(r => {
                    if (r.profissional && r.profissional.trim()) {
                        mapaUnicos.set(r.profissional.trim().toUpperCase(), true);
                    }
                });
                registrosMes.forEach(r => {
                    if (r.profissional && r.profissional.trim()) {
                        mapaUnicos.set(r.profissional.trim().toUpperCase(), true);
                    }
                });

                const ordenada = [];
                mapaUnicos.forEach((_, nome) => ordenada.push(nome));
                ordenada.sort((a, b) => a.localeCompare(b));

                cacheProfissionaisPorMes.set(chaveMes, ordenada);
                listaProfissionaisMesAtual = ordenada;
            } catch (e) {
                console.warn('Erro ao buscar profissionais do mês em Pesquisar Agendamentos:', e);
            } finally {
                carregandoProfissionaisMes = false;
                renderizarSeletorProfissional();
            }
        }

        async function selecionarProfissionalAtivo(novoValor) {
            menuProfAberto = false;
            const dias = getDiasDaSemanaAtual();

            if (novoValor === CONFIG.nomeLocalTodos) {
                profissionalAtivo = CONFIG.nomeLocalTodos;
                idProfissionalAtivo = null;
                sairModoBloqueioLote();
                renderizarSeletorProfissional();

                const grade = app.querySelector('#grade-semana');
                if (grade) grade.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:60px; color:#0e6251; font-size:14px;">⏳ Carregando agenda e horários livres de todos os profissionais...</div>`;

                const [ofertas, mapaBloqueios] = await Promise.all([
                    buscarOfertasDaSemana('', dias[0].dataBR, dias[4].dataBR),
                    buscarMapaMotivosBloqueio(dias[0].dataBR, dias[4].dataBR, '')
                ]);
                ofertasSemanaCache = ofertas || [];
                motivosBloqueioCache = mapaBloqueios || new Map();

                desenharGradeComCache();
                return;
            }

            profissionalAtivo = novoValor.toUpperCase();
            renderizarSeletorProfissional();

            const grade = app.querySelector('#grade-semana');
            if (grade) grade.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:60px; color:#165C9F; font-size:14px;">⏳ Carregando agenda de ${profissionalAtivo}...</div>`;

            idProfissionalAtivo = await buscarIdProfissionalPorNome(profissionalAtivo);

            const [ofertas, mapaBloqueios] = await Promise.all([
                idProfissionalAtivo ? buscarOfertasDaSemana(idProfissionalAtivo, dias[0].dataBR, dias[4].dataBR) : Promise.resolve([]),
                buscarMapaMotivosBloqueio(dias[0].dataBR, dias[4].dataBR, profissionalAtivo)
            ]);
            ofertasSemanaCache = ofertas || [];
            motivosBloqueioCache = mapaBloqueios || new Map();

            desenharGradeComCache();
        }

        function formatarPrimeiroNomeComSiglas(nomeCompleto) {
            const partes = String(nomeCompleto || '').trim().split(/\s+/).filter(Boolean);
            if (partes.length <= 1) return nomeCompleto;
            const preposicoes = new Set(['DE', 'DA', 'DO', 'DOS', 'DAS', 'E']);
            const primeiro = partes[0];
            const siglas = partes.slice(1)
            .filter(p => !preposicoes.has(p.toUpperCase()))
            .map(p => `${p[0].toUpperCase()}.`);
            return `${primeiro} ${siglas.join(' ')}`.trim();
        }

        function renderizarSeletorProfissional() {
            const barra = app.querySelector('#barra-profissionais');
            if (!barra) return;

            const nomeExibido = formatarPrimeiroNomeComSiglas(profissionalAtivo);

            barra.innerHTML = `
                <span title="${profissionalAtivo}" style="display:inline-flex; align-items:center; gap:5px; padding:4px 11px; border-radius:14px; font-size:11.5px; font-weight:bold; background:#165C9F; color:#fff; white-space:nowrap;">
                    <span>👤</span>
                    <span>${nomeExibido}</span>
                </span>
            `;
        }

        function atualizarContadoresSemana() {
            const box = app.querySelector('#barra-contadores-itens') || app.querySelector('#barra-contadores-semana');
            if (!box) return;

            const modoTodosLocal = isModoLocalTodos();
            const doDiaOuSemana = registrosSemanaCache.filter(r =>
                                                              modoTodosLocal ? true : mesmoProfissionalGSUS(r.profissional, profissionalAtivo)
                                                             );

            const agendamentosAtivos = doDiaOuSemana.filter(r => {
                const s = (r.situacao || '').toLowerCase();
                return !s.includes('cancelado') && !s.includes('transferido');
            });

            const qtdAgendamentos = agendamentosAtivos.length;

            const qtdAtendimentos = agendamentosAtivos.filter(r => {
                const s = normalizarTexto(r.situacao || '');
                return (s.includes('atendido') && !s.includes('nao atendido')) || s.includes('realizado');
            }).length;

            const qtdFaltas = agendamentosAtivos.filter(r => {
                if (isFaltaPaciente(r) || isMudancaData(r)) return true;
                const s = normalizarTexto(r.situacao || '');
                const m = normalizarTexto(r.motivo || '');
                return /falta|faltou|ausenc|nao compareceu|abandono|nao atendido/.test(`${s} ${m}`);
            }).length;

            const motivoAlvoObj = MOTIVOS_BLOQUEIO.find(m => m.value === filtroMotivoBloqueio);
            const motivoAlvoNorm = motivoAlvoObj ? normalizarTexto(motivoAlvoObj.text) : '';

            const qtdBloqueios = ofertasSemanaCache.filter(o => {
                if (!(o.situacao || '').toLowerCase().includes('bloqueado')) return false;
                if (filtroMotivoBloqueio === 'TODOS') return true;
                const hora5 = (o.horaInicio || '').slice(0, 5);
                const mot = motivosBloqueioCache.get(String(o.codOfertaHorario || '')) ||
                      motivosBloqueioCache.get(`DT_${o.data} ${hora5}`) ||
                      motivosBloqueioCache.get(`DT_ANY_${o.data} ${hora5}`) || '';
                const motNorm = normalizarTexto(mot);
                return motivoAlvoNorm ? motNorm.includes(motivoAlvoNorm) : false;
            }).length;

            const nomeMotivoAtual = filtroMotivoBloqueio === 'TODOS'
            ? 'Todos os bloqueios'
            : (motivoAlvoObj?.text || 'Bloqueios');

            const optsBloqHtml = [
                `<option value="TODOS" ${filtroMotivoBloqueio === 'TODOS' ? 'selected' : ''}>Todos os bloqueios</option>`,
                ...MOTIVOS_BLOQUEIO.map(m =>
                                        `<option value="${m.value}" ${m.value === filtroMotivoBloqueio ? 'selected' : ''}>${m.text}</option>`
                )
            ].join('');

            box.innerHTML = `
                <span title="Agendamentos na semana" style="display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:14px; background:#fef7e0; border:1px solid #f9ab00; color:#b06000; font-weight:bold;">
                    📅 <span>${qtdAgendamentos}</span>
                </span>
                <span title="Atendimentos realizados" style="display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:14px; background:#e6f4ea; border:1px solid #1e8e3e; color:#137333; font-weight:bold;">
                    ✅ <span>${qtdAtendimentos}</span>
                </span>
                <span title="Faltas / Não realizados" style="display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:14px; background:#fdecea; border:1px solid #d93025; color:#a50e0e; font-weight:bold;">
                    🚫 <span>${qtdFaltas}</span>
                </span>
                <span id="wrap-bloq-contador" style="position:relative; display:inline-flex; align-items:center;">
                    <button type="button" id="btn-bloq-contador" title="${nomeMotivoAtual} — Clique para escolher o motivo" style="display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:14px; background:#f1f5f9; border:1px solid #94a3b8; color:#334155; font-weight:bold; font-size:12px; cursor:pointer; white-space:nowrap;">
                        🔒 <span>${qtdBloqueios}</span>
                    </button>
                    <select id="sel-filtro-tipo-bloqueio" style="display:none; position:absolute; bottom:calc(100% + 4px); left:0; z-index:9600; padding:4px 7px; border:1px solid #94a3b8; border-radius:6px; font-size:11.5px; font-weight:600; background:#fff; color:#1e293b; box-shadow:0 6px 16px rgba(0,0,0,0.18); cursor:pointer;">
                        ${optsBloqHtml}
                    </select>
                </span>
            `;

            const btnBloq = box.querySelector('#btn-bloq-contador');
            const selBloq = box.querySelector('#sel-filtro-tipo-bloqueio');

            if (btnBloq && selBloq) {
                btnBloq.onclick = (e) => {
                    e.stopPropagation();
                    const abrindo = selBloq.style.display === 'none';
                    selBloq.style.display = abrindo ? 'block' : 'none';
                    if (abrindo) {
                        selBloq.focus();
                        try { selBloq.showPicker?.(); } catch (_) {}
                    }
                };

                selBloq.onclick = (e) => e.stopPropagation();

                selBloq.onchange = (e) => {
                    filtroMotivoBloqueio = e.target.value;
                    selBloq.style.display = 'none';
                    atualizarContadoresSemana();
                };

                selBloq.onblur = () => {
                    setTimeout(() => { selBloq.style.display = 'none'; }, 120);
                };
            }
        }

        function desenharGradeComCache() {
            atualizarContadoresSemana();
            const dias = getDiasDaSemanaAtual();
            const grade = app.querySelector('#grade-semana');
            const bannerTransf = app.querySelector('#banner-transferencia');
            const bannerLote = app.querySelector('#banner-bloqueio-lote');
            const btnBloqVarios = document.querySelector('#btn-bloquear-varios');
            if (!grade) return;

            const modoTodosLocal = isModoLocalTodos();
            const privacidadeAtiva = isModoPrivacidadeAtivo();
            const estiloUmaLinha = `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`;
            const estiloCardPadrao = `
                height: 44px; box-sizing: border-box;
                display: flex; flex-direction: column; justify-content: space-between;
                border-radius: 5px; padding: 5px 8px; margin-bottom: 5px;
                cursor: pointer; font-size: 11px; overflow: hidden;
            `;

            const montarTagOrgaoCard_ = (prontuario) => {
                const org = detectarOrgaoCachePaciente_(prontuario);
                if (!org || org === 'Sem vínculo consultado' || org === 'Não identificado' || org === 'Servidor (Órgão não cacheado)') {
                    return '';
                }
                const isDep = org.startsWith('Dependente');
                let sigla = '';
                if (org.includes('PMPR')) sigla = 'PMPR';
                else if (org.includes('PCPR')) sigla = 'PCPR';
                else if (org.includes('CBMPR')) sigla = 'CBMPR';
                else if (org.includes('DEPPEN')) sigla = 'DEPPEN';
                else if (org.includes('PCP')) sigla = 'PCP';
                else if (org.includes('QPPE')) sigla = 'QPPE';
                else if (isDep) sigla = 'Dep.';
                else return '';

                const rotulo = isDep && sigla !== 'Dep.' ? `Dep. ${sigla}` : sigla;
                const bg = isDep ? '#f3e8ff' : '#e0f2fe';
                const cor = isDep ? '#6b21a8' : '#0369a1';
                const borda = isDep ? '#d8b4fe' : '#bae6fd';
                return `<span title="${org.replace(/"/g, '&quot;')}" style="flex-shrink:0; padding:0 4px; border-radius:3px; background:${bg}; color:${cor}; border:1px solid ${borda}; font-size:9px; font-weight:700; line-height:1.35;">${rotulo}</span>`;
            };

            if (btnBloqVarios) {
                btnBloqVarios.style.background = modoBloqueioLote ? '#2c3e50' : '#5d6d7e';
                btnBloqVarios.innerText = modoBloqueioLote ? '🔒 Bloqueando Vários...' : '🔒 Bloquear Vários';
            }

            if (transferenciaAtiva) {
                const avisoAdmBanner = isPresencaConfirmada(transferenciaAtiva) ? ' (a admissão será cancelada automaticamente)' : '';
                bannerTransf.style.display = 'flex';
                bannerTransf.innerHTML = `
                    <span>🔁 <b>Modo Transferência:</b> movendo <b class="gsus-censurar">${abreviarNome(transferenciaAtiva.nome)}</b> (${transferenciaAtiva.dataHora})${avisoAdmBanner}. Clique em um horário <b>Livre</b> ou <b>🔒 Bloqueado</b>.</span>
                    <button id="btn-cancelar-transf" style="padding:4px 10px; background:#fff; color:#7d3c98; border:none; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;">Cancelar (ESC)</button>
                `;
                bannerTransf.querySelector('#btn-cancelar-transf').onclick = cancelarTransferencia;
            } else {
                bannerTransf.style.display = 'none';
            }

            if (modoBloqueioLote) {
                const qtdSel = ofertasSelecionadasBloqueio.size;
                bannerLote.style.display = 'flex';
                bannerLote.innerHTML = `
                    <span>🔒 <b>Bloqueio em Lote:</b> clique nos horários <b>Livres</b> (pode navegar entre semanas). Selecionados: <b>${qtdSel}</b></span>
                    <div style="display:flex; gap:6px;">
                        <button id="btn-confirmar-lote-banner" ${qtdSel === 0 ? 'disabled' : ''} style="padding:4px 12px; background:${qtdSel > 0 ? '#27ae60' : '#95a5a6'}; color:#fff; border:none; border-radius:4px; cursor:${qtdSel > 0 ? 'pointer' : 'not-allowed'}; font-weight:bold; font-size:11px;">
                            ✓ Confirmar Bloqueio (${qtdSel})
                        </button>
                        <button id="btn-limpar-lote-banner" style="padding:4px 10px; background:#fff; color:#2c3e50; border:none; border-radius:4px; cursor:pointer; font-size:11px;">
                            Limpar
                        </button>
                        <button id="btn-cancelar-lote-banner" style="padding:4px 10px; background:#c0392b; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;">
                            Sair (ESC)
                        </button>
                    </div>
                `;
                bannerLote.querySelector('#btn-confirmar-lote-banner').onclick = () => {
                    if (ofertasSelecionadasBloqueio.size > 0) {
                        abrirModalSlotDisponivel(Array.from(ofertasSelecionadasBloqueio.values()));
                    }
                };
                bannerLote.querySelector('#btn-limpar-lote-banner').onclick = () => {
                    ofertasSelecionadasBloqueio.clear();
                    desenharGradeComCache();
                };
                bannerLote.querySelector('#btn-cancelar-lote-banner').onclick = sairModoBloqueioLote;
            } else {
                bannerLote.style.display = 'none';
            }

            grade.innerHTML = '';

            dias.forEach(dia => {
                const col = document.createElement('div');
                col.style.cssText = `
                    background: #fff; border-radius: 8px;
                    border: ${dia.isHoje ? '2px solid #165C9F' : '1px solid #dce4ec'};
                    display: flex; flex-direction: column; overflow: hidden; min-width: 0;
                `;

                const cab = document.createElement('div');
                cab.style.cssText = `
                    padding: 7px 10px; text-align: center; font-weight: bold; font-size: 13px;
                    background: ${dia.isHoje ? '#165C9F' : '#e9eff5'};
                    color: ${dia.isHoje ? '#fff' : '#2c3e50'};
                `;
                cab.innerHTML = `${dia.nome}<div style="font-size:11px; font-weight:normal; opacity:0.9;">${dia.dataBR}</div>`;

                if (modoBloqueioLote && !modoTodosLocal) {
                    const livresDoDia = ofertasSemanaCache.filter(o => o.data === dia.dataBR && o.situacao.toLowerCase().includes('livre'));
                    if (livresDoDia.length > 0) {
                        const todosMarcados = livresDoDia.every(o => ofertasSelecionadasBloqueio.has(o.codOfertaHorario));
                        const btnDia = document.createElement('button');
                        btnDia.type = 'button';
                        btnDia.innerText = todosMarcados ? '☑ Desmarcar dia' : `☐ Selecionar dia (${livresDoDia.length})`;
                        btnDia.style.cssText = `
                            margin-top: 5px; padding: 2px 7px; font-size: 10px; border-radius: 4px; cursor: pointer;
                            border: 1px solid ${dia.isHoje ? '#fff' : '#5d6d7e'};
                            background: ${dia.isHoje ? 'rgba(255,255,255,0.18)' : '#fff'};
                            color: ${dia.isHoje ? '#fff' : '#2c3e50'};
                        `;
                        btnDia.onclick = () => {
                            if (todosMarcados) {
                                livresDoDia.forEach(o => ofertasSelecionadasBloqueio.delete(o.codOfertaHorario));
                                desenharGradeComCache();
                            } else {
                                livresDoDia.forEach(o => ofertasSelecionadasBloqueio.set(o.codOfertaHorario, o));
                                desenharGradeComCache();
                                abrirModalRecorrenciaSemanas(
                                    livresDoDia,
                                    `Todos os horários livres de ${dia.nome} (${dia.dataBR})`
                                );
                            }
                        };
                        cab.appendChild(btnDia);
                    }
                }

                col.appendChild(cab);

                const listaDia = document.createElement('div');
                listaDia.style.cssText = `padding: 7px; flex: 1; overflow-y: auto; max-height: 620px;`;

                const doDia = registrosSemanaCache
                .filter(r => r.data === dia.dataBR)
                .filter(r => modoTodosLocal ? true : mesmoProfissionalGSUS(r.profissional, profissionalAtivo))
                .filter(r => {
                    if (modoBloqueioLote) return false;
                    const cat = classificarStatusAgendamentoFiltro(r);
                    return Boolean(filtrosVisiveis[cat]);
                })
                .sort((a, b) => a.hora.localeCompare(b.hora) || (a.profissional || '').localeCompare(b.profissional || ''));
                if (transferenciaAtiva) {
                    const ofertasDia = ofertasSemanaCache
                    .filter(o => o.data === dia.dataBR)
                    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio) || (a.profissional || '').localeCompare(b.profissional || ''));

                    if (ofertasDia.length === 0) {
                        listaDia.innerHTML = `<div style="text-align:center; color:#aaa; font-size:11px; margin-top:20px;">Sem ofertas neste dia</div>`;
                    } else {
                        ofertasDia.forEach(of => {
                            const s = of.situacao.toLowerCase();
                            if (s.includes('livre') || s.includes('bloqueado')) {
                                const isBloq = s.includes('bloqueado');
                                const motivoBloq = isBloq
                                ? (motivosBloqueioCache.get(of.codOfertaHorario) || motivosBloqueioCache.get(`DT_${of.data} ${of.horaInicio}`) || '')
                                : '';
                                const motivoCurto = abreviarMotivo(motivoBloq);
                                const linhaBaixoDrop = isBloq
                                ? (motivoCurto ? `${motivoCurto} • Soltar` : 'Desbloquear e soltar')
                                : 'Transferir para cá';

                                const dropSlot = document.createElement('div');
                                dropSlot.style.cssText = `
                                    ${estiloCardPadrao}
                                    border: 1px dashed ${isBloq ? '#c0392b' : '#1e8e3e'};
                                    border-left: 4px solid ${isBloq ? '#c0392b' : '#1e8e3e'};
                                    background: ${isBloq ? '#fdedec' : '#eafaf1'};
                                    color: ${isBloq ? '#922b21' : '#196f3d'};
                                `;
                                dropSlot.innerHTML = `
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-weight:bold;">
                                        <span style="white-space:nowrap; font-size:12px;">${isBloq ? '🔒 ' : ''}${of.horaInicio}</span>
                                        <span style="font-size:10px; ${estiloUmaLinha}">${isBloq ? 'Bloqueado' : 'Livre'}</span>
                                    </div>
                                    <div style="font-size:10px; font-weight:bold; ${estiloUmaLinha}" title="${motivoBloq}">${linhaBaixoDrop}</div>
                                `;
                                dropSlot.onmouseover = () => dropSlot.style.borderStyle = 'solid';
                                dropSlot.onmouseout = () => dropSlot.style.borderStyle = 'dashed';
                                dropSlot.onclick = () => finalizarSoltarTicket(of);
                                listaDia.appendChild(dropSlot);
                            } else {
                                const agOcupado = registrosSemanaCache.find(a =>
                                                                            a.data === dia.dataBR &&
                                                                            (modoTodosLocal || mesmoProfissionalGSUS(a.profissional, profissionalAtivo)) &&
                                                                            a.hora.startsWith(of.horaInicio.slice(0, 5))
                                                                           );
                                const mini = document.createElement('div');
                                mini.style.cssText = `
                                    ${estiloCardPadrao}
                                    background: #f1f3f4; border-left: 4px solid #9aa0a6;
                                    color: #555; opacity: 0.75; cursor: default;
                                `;
                                mini.title = (!privacidadeAtiva && agOcupado) ? agOcupado.nome : of.situacao;
                                mini.innerHTML = `
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-weight:bold;">
                                        <span style="white-space:nowrap; font-size:12px;">${of.horaInicio}</span>
                                        <span style="font-size:10px; ${estiloUmaLinha}">${of.situacao}</span>
                                    </div>
                                    <div class="${agOcupado ? 'gsus-censurar' : ''}" style="font-weight:bold; ${estiloUmaLinha}">${agOcupado ? abreviarNome(agOcupado.nome) : of.situacao}</div>
                                `;
                                listaDia.appendChild(mini);
                            }
                        });
                    }
                } else {
                    const itensMistos = doDia.map(ag => ({
                        tipo: 'agendamento',
                        hora: ag.hora,
                        prof: ag.profissional || '',
                        dados: ag
                    }));

                    ofertasSemanaCache
                        .filter(o => o.data === dia.dataBR)
                        .forEach(of => {
                        const sit = of.situacao.toLowerCase();
                        if (!modoBloqueioLote && filtrosVisiveis.bloqueado && sit.includes('bloqueado')) {
                            itensMistos.push({ tipo: 'bloqueado', hora: of.horaInicio, prof: of.profissional || '', dados: of });
                        } else if ((filtrosVisiveis.livre || modoBloqueioLote) && sit.includes('livre')) {
                            itensMistos.push({ tipo: 'livre', hora: of.horaInicio, prof: of.profissional || '', dados: of });
                        }
                    });

                    itensMistos.sort((a, b) => a.hora.localeCompare(b.hora) || a.prof.localeCompare(b.prof));

                    if (itensMistos.length === 0) {
                        const soLivreMarcado = filtrosVisiveis.livre && FILTROS_STATUS_OPCOES.every(op => op.chave === 'livre' || !filtrosVisiveis[op.chave]);
                        const msgVazio = (soLivreMarcado || modoBloqueioLote) ? 'Sem horários livres' : 'Sem registros';
                        listaDia.innerHTML = `<div style="text-align:center; color:#aaa; font-size:11px; margin-top:20px;">${msgVazio}</div>`;
                    } else {
                        itensMistos.forEach(item => {
                            if (item.tipo === 'bloqueado') {
                                if (!filtrosVisiveis.bloqueado) return;
                                const of = item.dados || item.of || item;
                                const hora5 = (of.horaInicio || '').slice(0, 5);
                                const motivoBloq = motivosBloqueioCache.get(String(of.codOfertaHorario || '')) ||
                                      motivosBloqueioCache.get(`DT_${of.data} ${hora5}`) ||
                                      motivosBloqueioCache.get(`DT_ANY_${of.data} ${hora5}`) || '';
                                const motivoCurto = motivoBloq.length > 36 ? motivoBloq.slice(0, 34) + '…' : motivoBloq;

                                const cardBloq = document.createElement('div');
                                cardBloq.style.cssText = `
                                    ${estiloCardPadrao}
                                    background: repeating-linear-gradient(45deg, #f7f7f7, #f7f7f7 6px, #efefef 6px, #efefef 12px);
                                    border-left: 4px solid #7f8c8d; color: #555;
                                `;
                                cardBloq.innerHTML = `
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-weight:bold;">
                                        <span style="white-space:nowrap; font-size:12px;">🔒 ${of.horaInicio}</span>
                                        <span style="font-size:10px; ${estiloUmaLinha}">Bloqueado</span>
                                    </div>
                                    <div style="font-size:10px; color:#444; font-style:italic; ${estiloUmaLinha}" title="${motivoBloq}">${motivoCurto || 'Horário bloqueado'}</div>
                                `;
                                cardBloq.title = motivoBloq ? `${motivoBloq} — Clique para agendar ou desbloquear` : 'Clique para agendar ou desbloquear este horário';
                                cardBloq.onclick = () => abrirModalSlotDisponivel(of, motivoBloq);
                                listaDia.appendChild(cardBloq);
                            } else if (item.tipo === 'livre') {
                                const of = item.dados;
                                const selecionadoLote = modoBloqueioLote && ofertasSelecionadasBloqueio.has(of.codOfertaHorario);

                                const cardLivre = document.createElement('div');
                                cardLivre.style.cssText = `
                                    ${estiloCardPadrao}
                                    background: ${selecionadoLote ? '#2c3e50' : '#f0fbf4'};
                                    border: ${selecionadoLote ? '2px solid #1a252f' : '1px dashed #2ecc71'};
                                    border-left: 4px solid ${selecionadoLote ? '#f39c12' : '#27ae60'};
                                    color: ${selecionadoLote ? '#fff' : '#1e8449'};
                                    transition: background 0.12s;
                                `;
                                cardLivre.innerHTML = `
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-weight:bold;">
                                        <span style="white-space:nowrap; font-size:12px;">${selecionadoLote ? '☑️ ' : ''}${of.horaInicio}</span>
                                        <span style="font-size:10px; ${estiloUmaLinha}">${selecionadoLote ? 'Selecionado' : 'Livre'}</span>
                                    </div>
                                    <div style="font-size:10px; opacity:0.85; ${estiloUmaLinha}">${selecionadoLote ? 'Incluído no bloqueio' : 'Clique para agendar'}</div>
                                `;
                                cardLivre.title = modoBloqueioLote
                                    ? 'Clique para selecionar/desmarcar para bloqueio em lote'
                                : 'Clique para agendar ou bloquear este horário';
                                if (!modoBloqueioLote) {
                                    cardLivre.onmouseover = () => cardLivre.style.background = '#e1f7ea';
                                    cardLivre.onmouseout = () => cardLivre.style.background = '#f0fbf4';
                                }
                                cardLivre.onclick = () => {
                                    if (modoBloqueioLote) {
                                        toggleOfertaBloqueioLote(of);
                                    } else {
                                        abrirModalSlotDisponivel(of, '');
                                    }
                                };
                                listaDia.appendChild(cardLivre);
                            } else {
                                const ag = item.dados;
                                const st = estiloStatus(ag);
                                const motivoCurto = abreviarMotivo(ag.motivo);
                                const statusOuMotivoTopo = motivoCurto || ag.situacao;

                                const card = document.createElement('div');
                                card.style.cssText = `
                                    ${estiloCardPadrao}
                                    background: ${st.bg}; border-left: 4px solid ${st.border};
                                    transition: transform 0.1s;
                                `;
                                card.innerHTML = `
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-weight:bold; color:${st.text};">
                                        <span style="white-space:nowrap; font-size:12px;">${ag.hora}</span>
                                        <span style="font-size:10px; ${estiloUmaLinha}" title="${ag.motivo ? `${ag.situacao} (${ag.motivo})` : ag.situacao}">${statusOuMotivoTopo}</span>
                                    </div>
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; min-width:0;">
                                        <div class="gsus-censurar" style="font-weight:bold; color:#111; line-height:1.2; min-width:0; flex:1; ${estiloUmaLinha}" title="${privacidadeAtiva ? '' : ag.nome}">${abreviarNome(ag.nome)}</div>
                                        ${montarTagOrgaoCard_(ag.prontuario)}
                                    </div>
                                `;
                                card.onmouseover = () => card.style.transform = 'scale(1.015)';
                                card.onmouseout = () => card.style.transform = 'scale(1)';
                                card.onclick = () => abrirModalPaciente(ag);
                                listaDia.appendChild(card);
                            }
                        });
                    }
                }

                col.appendChild(listaDia);
                grade.appendChild(col);
            });
        }

        function obterVersaoLocalAutomatica() {
            try {
                if (typeof GM_info !== 'undefined' && GM_info?.script?.version) {
                    return String(GM_info.script.version).trim();
                }
            } catch (_) {}

            try {
                const scripts = Array.from(document.querySelectorAll('script'));
                for (const sc of scripts) {
                    const txt = sc.textContent || '';
                    if (txt.includes('GSUS - Painel Central') && txt.includes('@version')) {
                        const m = txt.match(/\/\/\s*@version\s+([^\r\n]+)/i);
                        if (m && m[1]) return m[1].trim();
                    }
                }
            } catch (_) {}

            return '10.50';
        }

        const VERSAO_SCRIPT_LOCAL = obterVersaoLocalAutomatica();

        async function verificarEAtualizarScriptTampermonkey(btnEl = null) {
            const metaScript = (typeof GM_info !== 'undefined' && GM_info?.script) ? GM_info.script : {};
            const versaoAtual = String(VERSAO_SCRIPT_LOCAL || metaScript.version || '').trim();
            const urlBase = String(
                metaScript.downloadURL ||
                metaScript.updateURL ||
                'https://gist.githubusercontent.com/rafaelprumos/442eaad53bb7fb4c7711606ddfe5d50e/raw/gsus-painel-central.user.js'
            ).trim();

            if (!urlBase) {
                alert('URL de atualização não configurada no cabeçalho do script.');
                return;
            }

            const textoOriginalBtn = btnEl ? btnEl.innerHTML : '';
            if (btnEl) {
                btnEl.disabled = true;
                btnEl.innerHTML = '⏳ Atualizando...';
            }

            const abrirInstalador = (urlComCacheBuster) => {
                if (typeof GM_openInTab === 'function') {
                    GM_openInTab(urlComCacheBuster, { active: true, insert: true });
                } else {
                    const w = window.open(urlComCacheBuster, '_blank');
                    if (!w) {
                        alert('O navegador bloqueou a aba de atualização. Permita pop-ups para gsus.pr.gov.br e clique novamente.');
                    }
                }
            };

            try {
                const urlCheck = `${urlBase}${urlBase.includes('?') ? '&' : '?'}nocache=${Date.now()}`;
                let codigoRemoto = '';

                if (typeof GM_xmlhttpRequest === 'function') {
                    const res = await gmFetch(urlCheck, { method: 'GET' });
                    codigoRemoto = res?.responseText || '';
                } else {
                    const r = await fetch(urlCheck, { cache: 'no-store' });
                    codigoRemoto = await r.text();
                }

                const matchVer = codigoRemoto.match(/\/\/\s*@version\s+([^\r\n]+)/i);
                const versaoRemota = matchVer ? matchVer[1].trim() : '';

                if (versaoRemota && versaoRemota === versaoAtual) {
                    const confirmarMesma = confirm(
                        `Você já está na versão mais recente (v${versaoAtual}).\n\nDeseja abrir a tela de reinstalação do Tampermonkey mesmo assim?`
                    );
                    if (confirmarMesma) {
                        abrirInstalador(urlCheck);
                    }
                    return;
                }

                abrirInstalador(urlCheck);
            } catch (err) {
                abrirInstalador(`${urlBase}${urlBase.includes('?') ? '&' : '?'}nocache=${Date.now()}`);
            } finally {
                if (btnEl) {
                    btnEl.disabled = false;
                    btnEl.innerHTML = textoOriginalBtn || '🔄 ATUALIZAR VERSÃO';
                }
            }
        }

        function compararVersoesScript(verAtual, verRemota) {
            const a = String(verAtual || '').trim();
            const b = String(verRemota || '').trim();
            if (!a || !b || a === b) return false;

            const pa = a.split('.').map(n => parseInt(n, 10));
            const pb = b.split('.').map(n => parseInt(n, 10));
            const todosNumericos = !pa.some(Number.isNaN) && !pb.some(Number.isNaN);

            if (todosNumericos) {
                const len = Math.max(pa.length, pb.length);
                for (let i = 0; i < len; i++) {
                    const diff = (pb[i] || 0) - (pa[i] || 0);
                    if (diff !== 0) return diff > 0;
                }
                return false;
            }
            return b !== a;
        }

        async function checarAtualizacaoAutomaticaAoIniciar() {
            const btn = document.getElementById('btn-atualizar-versao-rodape');
            if (btn) btn.style.display = 'none';

            const versaoAtual = String(VERSAO_SCRIPT_LOCAL || '').trim();
            const urlBase = 'https://gist.githubusercontent.com/rafaelprumos/442eaad53bb7fb4c7711606ddfe5d50e/raw/gsus-painel-central.user.js';

            try {
                const urlCheck = `${urlBase}?nocache=${Date.now()}&_=${Math.random().toString(36).slice(2)}`;
                let codigoRemoto = '';

                if (typeof gmFetch === 'function') {
                    const res = await gmFetch(urlCheck, { method: 'GET' });
                    codigoRemoto = res?.responseText || '';
                }

                if (!codigoRemoto) {
                    const r = await fetch(urlCheck, {
                        cache: 'no-store',
                        headers: {
                            'Cache-Control': 'no-cache, no-store, must-revalidate',
                            'Pragma': 'no-cache'
                        }
                    });
                    if (r.ok) {
                        codigoRemoto = await r.text();
                    }
                }

                if (!codigoRemoto) return;

                const matchVer = codigoRemoto.match(/\/\/\s*@version\s+([^\r\n]+)/i);
                const versaoRemota = matchVer ? matchVer[1].trim() : '';

                const alvoBtn = document.getElementById('btn-atualizar-versao-rodape');
                if (versaoRemota && (!versaoAtual || compararVersoesScript(versaoAtual, versaoRemota))) {
                    if (alvoBtn) {
                        alvoBtn.title = `Nova versão disponível (v${versaoAtual} → v${versaoRemota}). Clique para atualizar no Tampermonkey.`;
                        alvoBtn.style.display = 'inline-flex';
                    }
                } else if (alvoBtn) {
                    alvoBtn.style.display = 'none';
                }
            } catch (_) {
                const alvoBtn = document.getElementById('btn-atualizar-versao-rodape');
                if (alvoBtn) alvoBtn.style.display = 'none';
            }
        }

        (function aplicarAjustesVisuaisRodapeGSUS() {
            if (document.getElementById('gsus-estilo-rodape-discreto')) return;
            const style = document.createElement('style');
            style.id = 'gsus-estilo-rodape-discreto';
            style.textContent = `
                #barra_acao_bottom {
                    display: none !important;
                }
                #btn-atualizar-versao-rodape {
                    opacity: 0.35;
                    transition: opacity 0.18s ease, transform 0.18s ease;
                }
                #btn-atualizar-versao-rodape:hover,
                #btn-atualizar-versao-rodape:focus {
                    opacity: 1;
                }
            `;
            (document.head || document.documentElement).appendChild(style);
        })();

        async function renderizarAgenda() {
            const dias = getDiasDaSemanaAtual();
            const dataIni = dias[0].dataBR;
            const dataFim = dias[4].dataBR;
            const dataIni2Dig = `${dataIni.slice(0, 6)}${dataIni.slice(-2)}`;
            const dataFim2Dig = `${dataFim.slice(0, 6)}${dataFim.slice(-2)}`;

            const usuarioAtual = detectarUsuarioLogadoTopo();
            if (usuarioAtual && usuarioAtual !== profissionalAtivo) {
                profissionalAtivo = usuarioAtual;
                idProfissionalAtivo = normalizarTexto(usuarioAtual) === normalizarTexto(CONFIG.nomeProfissionalPadrao)
                    ? CONFIG.idProfissional
                    : null;
            }

            const cab = document.getElementById('cabecalho');
            if (cab) {
                const antigoCabBtn = document.getElementById('gsus-btn-cabecalho-central');
                if (antigoCabBtn) antigoCabBtn.remove();
                const antigaBarraTopo = document.getElementById('gsus-barra-acoes-topo-agenda');
                if (antigaBarraTopo) antigaBarraTopo.remove();

                if (getComputedStyle(cab).position === 'static') {
                    cab.style.position = 'relative';
                }

                const barraTopo = document.createElement('div');
                barraTopo.id = 'gsus-barra-acoes-topo-agenda';
                barraTopo.style.cssText = `
                    position: absolute;
                    top: 10px;
                    left: 50%;
                    transform: translateX(-50%);
                    z-index: 9000;
                    display: flex;
                    flex-wrap: nowrap;
                    align-items: center;
                    justify-content: center;
                    gap: 4px;
                    max-width: calc(100vw - 16px);
                    font-family: 'Segoe UI', Arial, sans-serif;
                `;

                const estiloBtnTopo = (bg, borda = 'rgba(0,0,0,0.15)', cor = '#fff') => `
                    display: inline-flex; align-items: center; gap: 3px;
                    padding: 4px 7px; background: ${bg}; color: ${cor};
                    border: 1px solid ${borda}; border-radius: 5px;
                    cursor: pointer; font-size: 11px; font-weight: bold;
                    box-shadow: 0 1px 4px rgba(0,0,0,0.14); white-space: nowrap;
                    line-height: 1.2;
                `;

                barraTopo.innerHTML = `
                    <button type="button" id="btn-agendar-rapido" style="${estiloBtnTopo('#1b7a46')}">➕ Agendar</button>
                    <button type="button" id="btn-agendar-lote" style="${estiloBtnTopo('#165C9F')}">📆 Agendar Lote</button>
                    <button type="button" id="btn-bloquear-varios" style="${estiloBtnTopo(modoBloqueioLote ? '#2c3e50' : '#5d6d7e')}">${modoBloqueioLote ? '🔒 Bloqueando...' : '🔒 Bloquear Vários'}</button>
                    <button type="button" id="btn-assinar-agenda" style="${estiloBtnTopo('#117864')}">✍️ Assinar Docs</button>
                    <button type="button" id="btn-privacidade-agenda" class="gsus-btn-toggle-privacidade" style="${estiloBtnTopo('#34495e')}">👁️</button>
                    <button type="button" id="btn-gsus-original" style="${estiloBtnTopo('#eee', '#999', '#333')}">🖥️ Original</button>
                `;

                cab.appendChild(barraTopo);

                // Oculta logo e imagem de fundo do GSUS no cabeçalho e exibe o Logo PRUMOS Completo no canto superior esquerdo
                if (!document.getElementById('gsus-estilo-cabecalho-limpo')) {
                    const styleCab = document.createElement('style');
                    styleCab.id = 'gsus-estilo-cabecalho-limpo';
                    styleCab.textContent = `
                        #cabecalho {
                            background: #ffffff !important;
                            background-color: #ffffff !important;
                            background-image: none !important;
                            min-height: 44px !important;
                            height: 44px !important;
                            overflow: hidden !important;
                        }
                        #cabecalho > *:not(#gsus-barra-acoes-topo-agenda):not(#gsus-logo-prumos-cabecalho) {
                            display: none !important;
                            visibility: hidden !important;
                        }
                        #gsus-logo-prumos-cabecalho {
                            position: absolute;
                            left: 14px;
                            top: 50%;
                            transform: translateY(-50%);
                            z-index: 9001;
                            height: 34px;
                            display: flex;
                            align-items: center;
                            pointer-events: none;
                        }
                        #gsus-logo-prumos-cabecalho img {
                            max-height: 34px;
                            max-width: 190px;
                            width: auto;
                            height: auto;
                            object-fit: contain;
                            display: block;
                        }
                        #gsus-barra-acoes-topo-agenda {
                            top: 50% !important;
                            transform: translate(-50%, -50%) !important;
                        }
                    `;
                    (document.head || document.documentElement).appendChild(styleCab);
                }

                if (!document.getElementById('gsus-logo-prumos-cabecalho')) {
                    const URL_LOGO_PRUMOS_COMPLETO = 'https://raw.githubusercontent.com/rafaelprumos/SIMBOLOS/main/LOGO%20PRUMOS%20COMPLETO.png';
                    const logoBox = document.createElement('div');
                    logoBox.id = 'gsus-logo-prumos-cabecalho';
                    logoBox.innerHTML = `<img src="${URL_LOGO_PRUMOS_COMPLETO}" alt="PRUMOS">`;
                    cab.appendChild(logoBox);

                    const imgEl = logoBox.querySelector('img');
                    if (window.__gsusCacheLogoPrumosCompleto) {
                        imgEl.src = window.__gsusCacheLogoPrumosCompleto;
                    } else if (typeof GM_xmlhttpRequest === 'function') {
                        GM_xmlhttpRequest({
                            method: 'GET',
                            url: URL_LOGO_PRUMOS_COMPLETO,
                            responseType: 'blob',
                            onload: (res) => {
                                if (res.status >= 200 && res.status < 300 && res.response && imgEl) {
                                    const reader = new FileReader();
                                    reader.onloadend = () => {
                                        const b64 = reader.result;
                                        if (b64) {
                                            window.__gsusCacheLogoPrumosCompleto = b64;
                                            imgEl.src = b64;
                                        }
                                    };
                                    reader.readAsDataURL(res.response);
                                }
                            }
                        });
                    }
                }

                barraTopo.querySelector('#btn-agendar-rapido').onclick = () => {
                    if (exibindoTelaOriginal) alternarVisualizacaoInicial(false);
                    cancelarTransferencia();
                    sairModoBloqueioLote();
                    abrirModalAgendarRapidoBarra();
                };

                barraTopo.querySelector('#btn-agendar-lote').onclick = () => {
                    if (exibindoTelaOriginal) alternarVisualizacaoInicial(false);
                    cancelarTransferencia();
                    sairModoBloqueioLote();
                    abrirModalAgendarEmLote();
                };

                barraTopo.querySelector('#btn-bloquear-varios').onclick = () => {
                    if (exibindoTelaOriginal) alternarVisualizacaoInicial(false);
                    if (modoBloqueioLote) {
                        sairModoBloqueioLote();
                    } else {
                        entrarModoBloqueioLote();
                    }
                };

                barraTopo.querySelector('#btn-assinar-agenda').onclick = () => {
                    localStorage.removeItem('gsus_auto_assinar_prontuario');
                    sessionStorage.removeItem('gsus_auto_assinar_prontuario');
                    localStorage.removeItem('gsus_job_pos_assinatura_central');
                    sessionStorage.setItem('gsus_modo_assinatura_oculto', '1');
                    sessionStorage.setItem('gsus_auto_assinar_geral', '1');
                    sessionStorage.removeItem('gsus_assinatura_etapa');
                    if (typeof window.gsusMostrarCortinaAssinatura === 'function') {
                        window.gsusMostrarCortinaAssinatura('Preparando assinatura digital...', 'Buscando documentos pendentes no GSUS...');
                    }
                    window.location.href = '/gsus-integrado/assinarDocumento.do?action=iniciarProcesso';
                };

                barraTopo.querySelector('#btn-privacidade-agenda').onclick = alternarModoPrivacidade;
                window._gsusRedesenharAgendaPrivacidade = desenharGradeComCache;
                atualizarBotoesPrivacidade();

                const btnOrig = barraTopo.querySelector('#btn-gsus-original');
                btnOrig.innerText = '🖥️ Original';
                btnOrig.title = 'Desativar temporariamente todo o Painel e o Novo Menu (voltar ao GSUS puro)';
                btnOrig.onclick = () => {
                    localStorage.setItem('gsus_modo_original_puro', '1');
                    window.location.reload();
                };
            }

            const qtdFiltrosMarcados = FILTROS_STATUS_OPCOES.filter(op => filtrosVisiveis[op.chave]).length;
            const totalFiltrosOpcoes = FILTROS_STATUS_OPCOES.length;

            // Calcula os intervalos DD/MM - DD/MM da semana anterior, da semana exibida e da próxima semana
            const fmtCurta = (d) => formatarDataBR(d).slice(0, 5);
            const periodoAntTxt = `${fmtCurta(adicionarDias(inicioSemanaAtual, -7))} - ${fmtCurta(adicionarDias(inicioSemanaAtual, -3))}`;
            const periodoAtualTxt = `${dataIni.slice(0, 5)} - ${dataFim.slice(0, 5)}`;
            const periodoProxTxt = `${fmtCurta(adicionarDias(inicioSemanaAtual, 7))} - ${fmtCurta(adicionarDias(inicioSemanaAtual, 11))}`;
            const isSemanaDeHoje = formatarDataBR(inicioSemanaAtual) === formatarDataBR(getInicioSemana(new Date()));

            app.innerHTML = `
                <style>
                    #barra-contadores-itens {
                        display: flex !important;
                        flex-wrap: wrap !important;
                        align-items: center !important;
                        gap: 6px !important;
                        margin: 0 !important;
                        padding: 0 !important;
                    }
                    #barra-contadores-itens > * {
                        display: inline-flex !important;
                        align-items: center !important;
                        justify-content: center !important;
                        gap: 5px !important;
                        height: 26px !important;
                        padding: 0 11px !important;
                        margin: 0 !important;
                        font-size: 12px !important;
                        font-weight: 700 !important;
                        line-height: 1 !important;
                        box-sizing: border-box !important;
                        vertical-align: middle !important;
                    }
                    #barra-contadores-itens > * span,
                    #barra-contadores-itens > * b,
                    #barra-contadores-itens > * strong {
                        font-size: 12px !important;
                        line-height: 1 !important;
                        display: inline-flex !important;
                        align-items: center !important;
                    }
                </style>

                <div id="cabecalho-controle-agenda" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px; margin-bottom:6px; padding-bottom:6px; border-bottom:1.5px solid #dce4ec;">
                    <div id="barra-profissionais" style="display:flex; align-items:center; gap:6px; font-size:11.5px; white-space:nowrap; min-width:0;"></div>

                    <div id="bloco-nav-semana" style="display:flex; align-items:center; gap:5px; margin:0 auto;">
                        <button id="btn-sem-ant" title="Ir para semana anterior (${periodoAntTxt})" style="display:inline-flex; align-items:center; gap:5px; padding:4px 9px; border:1px solid #cbd5e1; background:#fff; color:#334155; border-radius:6px; cursor:pointer; font-weight:600; font-size:11.5px; white-space:nowrap; box-shadow:0 1px 2px rgba(0,0,0,0.04);">
                            <span style="font-size:10px;">◀</span>
                            <span>${periodoAntTxt}</span>
                        </button>
                        <button id="btn-sem-hoje" title="${isSemanaDeHoje ? 'Semana atual' : 'Clique para voltar para a semana de Hoje'}" style="padding:4px 12px; border:1px solid #165C9F; background:#165C9F; color:#fff; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12px; white-space:nowrap; box-shadow:0 1px 3px rgba(22,92,159,0.25);">
                            ${periodoAtualTxt}
                        </button>
                        <button id="btn-sem-prox" title="Ir para próxima semana (${periodoProxTxt})" style="display:inline-flex; align-items:center; gap:5px; padding:4px 9px; border:1px solid #cbd5e1; background:#fff; color:#334155; border-radius:6px; cursor:pointer; font-weight:600; font-size:11.5px; white-space:nowrap; box-shadow:0 1px 2px rgba(0,0,0,0.04);">
                            <span>${periodoProxTxt}</span>
                            <span style="font-size:10px;">▶</span>
                        </button>
                    </div>

                    <div id="wrap-menu-filtros" style="position:relative;">
                        <button type="button" id="btn-toggle-filtros" style="display:inline-flex; align-items:center; gap:5px; padding:4px 10px; background:#fff; border:1px solid #cbd5e1; border-radius:6px; cursor:pointer; font-size:11.5px; font-weight:bold; color:#334155; box-shadow:0 1px 3px rgba(0,0,0,0.06); white-space:nowrap;">
                            <span>🔽 Filtros</span>
                            <span id="badge-qtd-filtros" style="background:#165C9F; color:#fff; border-radius:10px; padding:1px 6px; font-size:10px; display:inline-block;">${qtdFiltrosMarcados}/${totalFiltrosOpcoes}</span>
                            <span style="font-size:9px; color:#64748b;">▼</span>
                        </button>

                        <div id="dropdown-filtros-agenda" style="display:none; position:absolute; right:0; top:calc(100% + 5px); min-width:205px; background:#fff; border:1px solid #cbd5e1; border-radius:8px; box-shadow:0 8px 22px rgba(0,0,0,0.16); padding:8px 10px; z-index:9500; font-size:12px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; padding-bottom:6px; margin-bottom:5px; border-bottom:1px solid #e2e8f0;">
                                <span style="font-size:10.5px; font-weight:700; color:#64748b;">Exibir na agenda:</span>
                                <div style="display:flex; gap:4px;">
                                    <button type="button" id="btn-filtros-todos" style="border:1px solid #cbd5e1; background:#f8fafc; color:#165C9F; border-radius:4px; padding:1px 6px; font-size:10px; font-weight:700; cursor:pointer;">${qtdFiltrosMarcados > 0 ? 'Limpar' : 'Todos'}</button>
                                    <button type="button" id="btn-filtros-padrao" style="border:1px solid #cbd5e1; background:#f8fafc; color:#475569; border-radius:4px; padding:1px 6px; font-size:10px; font-weight:600; cursor:pointer;">Padrão</button>
                                </div>
                            </div>
                            ${FILTROS_STATUS_OPCOES.map(op => `
                                <label style="cursor:pointer; display:flex; align-items:center; justify-content:space-between; gap:7px; padding:5px 6px; border-radius:5px; color:#1e293b;">
                                    <span style="display:inline-flex; align-items:center; gap:7px;">
                                        <input type="checkbox" class="chk-filtro-status-agenda" data-chave="${op.chave}" ${filtrosVisiveis[op.chave] ? 'checked' : ''} style="margin:0; accent-color:#165C9F; cursor:pointer;">
                                        <span style="font-weight:${filtrosVisiveis[op.chave] ? '600' : '400'};">${op.rotulo}</span>
                                    </span>
                                    <span style="width:8px; height:8px; border-radius:50%; background:${op.cor}; display:inline-block; opacity:0.85;"></span>
                                </label>
                            `).join('')}
                        </div>
                    </div>
                </div>

                <div id="banner-bloqueio-lote" style="display:none; justify-content:space-between; align-items:center; background:#2c3e50; color:#fff; padding:6px 10px; border-radius:6px; margin-bottom:6px; font-size:11.5px;"></div>
                <div id="banner-transferencia" style="display:none; justify-content:space-between; align-items:center; background:#7d3c98; color:#fff; padding:6px 10px; border-radius:6px; margin-bottom:6px; font-size:11.5px;"></div>
                <div id="grade-semana" style="display:grid; grid-template-columns: repeat(5, minmax(0, 1fr)); align-items:stretch; gap:8px; min-height:clamp(260px, calc(100vh - 245px), 460px); height:auto;">
                    <div style="grid-column: 1 / -1; text-align:center; padding:40px 15px; color:#555; font-size:13px;">⏳ Carregando agenda da semana...</div>
                </div>
                <div id="barra-contadores-semana" style="position:relative; z-index:2; width:100%; box-sizing:border-box; flex-shrink:0; clear:both; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin-top:10px; padding:8px 0 2px 0; border-top:1px solid #dce4ec; background:transparent; font-size:12px;">
                    <div id="barra-contadores-itens"></div>
                    <button type="button" id="btn-atualizar-versao-rodape" title="Nova versão disponível no Gist"
                        style="display:none; align-items:center; gap:5px; height:26px; padding:0 11px; background:#0f766e; color:#fff; border:1px solid rgba(0,0,0,0.15); border-radius:13px; cursor:pointer; font-size:10.5px; font-weight:bold; box-shadow:0 1px 3px rgba(0,0,0,0.14); white-space:nowrap; box-sizing:border-box;">
                        🔄 ATUALIZAR VERSÃO
                    </button>
                </div>
            `;

            const btnAnt = app.querySelector('#btn-sem-ant');
            const btnHoje = app.querySelector('#btn-sem-hoje');
            const btnProx = app.querySelector('#btn-sem-prox');

            btnAnt.onclick = () => { inicioSemanaAtual = adicionarDias(inicioSemanaAtual, -7); renderizarAgenda(); };
            btnHoje.onclick = () => { inicioSemanaAtual = getInicioSemana(new Date()); renderizarAgenda(); };
            btnProx.onclick = () => { inicioSemanaAtual = adicionarDias(inicioSemanaAtual, 7); renderizarAgenda(); };

            renderizarSeletorProfissional();

            const btnAtualizarRodape = app.querySelector('#btn-atualizar-versao-rodape');
            if (btnAtualizarRodape) {
                btnAtualizarRodape.onclick = (ev) => {
                    verificarEAtualizarScriptTampermonkey(ev.currentTarget);
                };
            }

            checarAtualizacaoAutomaticaAoIniciar();

            const btnToggleFiltros = app.querySelector('#btn-toggle-filtros');
            const dropFiltros = app.querySelector('#dropdown-filtros-agenda');
            const badgeFiltros = app.querySelector('#badge-qtd-filtros');
            const btnFiltrosTodos = dropFiltros.querySelector('#btn-filtros-todos');

            const sincronizarUiFiltros = () => {
                const marcados = FILTROS_STATUS_OPCOES.filter(op => filtrosVisiveis[op.chave]).length;
                badgeFiltros.innerText = `${marcados}/${FILTROS_STATUS_OPCOES.length}`;
                if (btnFiltrosTodos) {
                    btnFiltrosTodos.innerText = marcados > 0 ? 'Limpar' : 'Todos';
                }
                dropFiltros.querySelectorAll('.chk-filtro-status-agenda').forEach(chk => {
                    const ativo = Boolean(filtrosVisiveis[chk.dataset.chave]);
                    chk.checked = ativo;
                    const txtSpan = chk.nextElementSibling;
                    if (txtSpan) txtSpan.style.fontWeight = ativo ? '600' : '400';
                });
            };

            btnToggleFiltros.onclick = (e) => {
                e.stopPropagation();
                dropFiltros.style.display = dropFiltros.style.display === 'none' ? 'block' : 'none';
            };

            dropFiltros.onclick = (e) => e.stopPropagation();

            if (!window._gsusListenerFecharFiltros) {
                window._gsusListenerFecharFiltros = true;
                document.addEventListener('click', () => {
                    const dd = document.getElementById('dropdown-filtros-agenda');
                    if (dd) dd.style.display = 'none';
                });
            }

            dropFiltros.querySelectorAll('.chk-filtro-status-agenda').forEach(chk => {
                chk.onchange = (e) => {
                    filtrosVisiveis[chk.dataset.chave] = e.target.checked;
                    sincronizarUiFiltros();
                    desenharGradeComCache();
                };
            });

            btnFiltrosTodos.onclick = () => {
                const temAlgumMarcado = FILTROS_STATUS_OPCOES.some(op => filtrosVisiveis[op.chave]);
                const novoEstado = !temAlgumMarcado;
                FILTROS_STATUS_OPCOES.forEach(op => { filtrosVisiveis[op.chave] = novoEstado; });
                sincronizarUiFiltros();
                desenharGradeComCache();
            };

            dropFiltros.querySelector('#btn-filtros-padrao').onclick = () => {
                FILTROS_STATUS_OPCOES.forEach(op => { filtrosVisiveis[op.chave] = op.padrao; });
                sincronizarUiFiltros();
                desenharGradeComCache();
            };

            try {
                if (!idProfissionalAtivo) {
                    idProfissionalAtivo = await buscarIdProfissionalPorNome(profissionalAtivo);
                }

                const idBuscaOfertas = idProfissionalAtivo || (
                    normalizarTexto(profissionalAtivo) === normalizarTexto(CONFIG.nomeProfissionalPadrao)
                        ? CONFIG.idProfissional
                        : ''
                );

                const [registros, ofertas, mapaBloqueios] = await Promise.all([
                 buscarSemanaCompleta('', dataIni, dataFim),
                 buscarOfertasDaSemana(idBuscaOfertas, dataIni, dataFim),
                 buscarMapaMotivosBloqueio(dataIni, dataFim, profissionalAtivo)
             ]);

             registrosSemanaCache = registros;
             ofertasSemanaCache = (ofertas || []).filter(o =>
                 !o.profissional || normalizarTexto(o.profissional) === normalizarTexto(profissionalAtivo)
             );
                motivosBloqueioCache = mapaBloqueios || new Map();

                desenharGradeComCache();
            } catch (err) {
                console.error('Erro ao carregar agenda semanal:', err);
                app.querySelector('#grade-semana').innerHTML = `<div style="grid-column:1/-1; color:red; text-align:center; padding:30px;">Erro ao carregar a agenda semanal.</div>`;
            }
        }

        renderizarAgenda();
        return;
    }

    // =========================================================================
    // NAS DEMAIS TELAS: BARRA INTEGRADA EM LINHA ÚNICA NO CABEÇALHO (#cabecalho)
    // =========================================================================
    const painelAntigo = document.getElementById('gsus-painel-lateral');
    if (painelAntigo) painelAntigo.remove();

    const cab = document.getElementById('cabecalho') || document.body;
    if (cab && getComputedStyle(cab).position === 'static') {
        cab.style.position = 'relative';
    }

    const painel = document.createElement('div');
    painel.id = 'gsus-painel-lateral';
    painel.style.cssText = `
        position: absolute;
        top: 10px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 9000;
        display: flex;
        flex-wrap: nowrap;
        align-items: center;
        justify-content: center;
        gap: 4px;
        font-family: 'Segoe UI', Arial, sans-serif;
    `;

    const estiloBtnTopo = (bg) => `
        display: inline-flex; align-items: center; gap: 3px;
        padding: 4px 7px; background: ${bg}; color: #fff;
        border: 1px solid rgba(0,0,0,0.15); border-radius: 5px;
        cursor: pointer; font-size: 11px; font-weight: bold;
        box-shadow: 0 1px 4px rgba(0,0,0,0.14); white-space: nowrap;
        line-height: 1.2;
    `;

    const estiloBadgeTopo = (bg, borda, cor) => `
        display: inline-flex; align-items: center;
        background: ${bg}; border: 1px solid ${borda}; color: ${cor};
        border-radius: 5px; padding: 3px 7px; font-size: 10px;
        font-weight: bold; white-space: nowrap; line-height: 1.2;
    `;

    // 1. Painel (sempre vai para a tela inicial do GSUS com o painel ativado)
    const btnVoltarAgenda = document.createElement('button');
    btnVoltarAgenda.type = 'button';
    btnVoltarAgenda.innerText = '📅 Painel';
    btnVoltarAgenda.style.cssText = estiloBtnTopo('#165C9F');
    btnVoltarAgenda.onclick = () => {
        localStorage.removeItem('gsus_modo_original_puro');
        window.location.href = '/gsus-integrado/inicial.do?action=carregarEASPadrao';
    };
    painel.appendChild(btnVoltarAgenda);

    // 2. Censurar / Privacidade
    const btnPriv = document.createElement('button');
    btnPriv.type = 'button';
    btnPriv.className = 'gsus-btn-toggle-privacidade';
    btnPriv.innerText = isModoPrivacidadeAtivo() ? '🙈 Censurado' : '👁️ Censurar';
    btnPriv.style.cssText = estiloBtnTopo('#34495e');
    btnPriv.onclick = alternarModoPrivacidade;
    painel.appendChild(btnPriv);

    // 3. Assinar Documentos (único, mantendo a lógica inteligente da sua barra)
    if (!window.location.href.includes('assinarDocumento.do')) {
        const btnIrAssinar = document.createElement('button');
        btnIrAssinar.type = 'button';
        btnIrAssinar.innerText = '✍️ Assinar Docs';
        btnIrAssinar.style.cssText = estiloBtnTopo('#1b7a46');
        btnIrAssinar.onclick = () => {
            if (win.codPacienteDTO) {
                const pront = String(win.codPacienteDTO).replace(/\D/g, '');
                if (pront) sessionStorage.setItem('gsus_auto_assinar_prontuario', pront);
            }
            window.location.href = '/gsus-integrado/assinarDocumento.do?action=iniciarProcesso';
        };
        painel.appendChild(btnIrAssinar);
    } else {
        const btnAssinarAgora = document.createElement('button');
        btnAssinarAgora.type = 'button';
        btnAssinarAgora.innerText = '✍️ Selecionar Todos e Assinar';
        btnAssinarAgora.style.cssText = estiloBtnTopo('#1b7a46');
        btnAssinarAgora.onclick = () => {
            if (!dispararAssinaturaEmLote()) {
                alert('Nenhum documento disponível para assinatura nesta lista.');
            }
        };
        painel.appendChild(btnAssinarAgora);
    }

    // 4. Ir para Protocolo
    if (document.getElementById('queixa') && typeof win.preencherFormularioPersonalizado === 'function') {
        const btnIrProtocolo = document.createElement('button');
        btnIrProtocolo.type = 'button';
        btnIrProtocolo.innerText = '📋 Protocolo';
        btnIrProtocolo.style.cssText = estiloBtnTopo('#7d3c98');
        btnIrProtocolo.onclick = () => win.preencherFormularioPersonalizado();
        painel.appendChild(btnIrProtocolo);
    }

    const pacienteAtualTela = obterPacienteContextoAtual();

    // 5. Enviar p/ Lista Espera + Engrenagem
    if (pacienteAtualTela.prontuario || document.getElementById('queixa') || document.forms['pesquisarProntuarioForm']) {
        const grupoEspera = document.createElement('div');
        grupoEspera.id = 'gsus-btn-lista-espera';
        grupoEspera.style.cssText = `display: inline-flex; align-items: center; gap: 3px;`;

        const btnListaEspera = document.createElement('button');
        btnListaEspera.type = 'button';
        btnListaEspera.innerText = '📋 Lista Espera';
        btnListaEspera.style.cssText = estiloBtnTopo('#1e8449');
        btnListaEspera.onclick = () => abrirModalEnviarListaEspera();

        const btnConfigEspera = document.createElement('button');
        btnConfigEspera.type = 'button';
        btnConfigEspera.innerText = '⚙️';
        btnConfigEspera.title = 'Configurar URL da Planilha Lista de Espera';
        btnConfigEspera.style.cssText = estiloBtnTopo('#34495e');
        btnConfigEspera.onclick = async () => {
            const novaUrl = await obterUrlListaEspera(true);
            if (novaUrl) alert('✅ URL da Planilha Lista de Espera salva com sucesso!');
        };

        grupoEspera.appendChild(btnListaEspera);
        grupoEspera.appendChild(btnConfigEspera);
        painel.appendChild(grupoEspera);
    }

    // 6. Controles dos Protocolos (364/363) e Documentos Personalizados (19, 12, 361) — Reativo a AJAX
    const existenteDrop = document.getElementById('gsus-drop-docs-flutuante');
    if (existenteDrop) existenteDrop.remove();

    function inicializarControlesFormularioProtocolo() {
        const codFormProt = String(document.getElementById('codFormularioPersonalizado')?.value || '');
        if (!codFormProt) return false;

        // Evita duplicar para o mesmo formulário já montado
        if (painel.dataset.protMontado === codFormProt) return true;

        // Tratamento específico para Declaração (19), Encaminhamento (12) e Porte de Arma (361)
        if (['19', '12', '361'].includes(codFormProt)) {
            painel.dataset.protMontado = codFormProt;
            painel.querySelectorAll('.gsus-ctrl-prot').forEach(el => el.remove());

            let tentDoc = 0;
            const waitCamposDoc = setInterval(() => {
                tentDoc++;
                const inputsDoc = document.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] input[type="text"]');
                if (inputsDoc.length === 0) {
                    if (tentDoc > 50) clearInterval(waitCamposDoc);
                    return;
                }
                clearInterval(waitCamposDoc);
                preencherDocumentoPersonalizadoEspecifico(codFormProt, painel);
            }, 250);

            return true;
        }

        const tituloFormProtNorm = normalizarTexto(document.getElementById('conteudo')?.innerText || '');
        const isProtocoloServidor = codFormProt === '364' || codFormProt === '357' ||
              tituloFormProtNorm.includes('ficha de atendimento obrigatoria - servidor');
        const isProtocoloDependente = codFormProt === '363' || codFormProt === '358' ||
              tituloFormProtNorm.includes('ficha de atendimento obrigatoria - dependente');

        if (!isProtocoloServidor && !isProtocoloDependente) return false;

        painel.dataset.protMontado = codFormProt;
        painel.querySelectorAll('.gsus-ctrl-prot').forEach(el => el.remove());

        const codPacAtual = String(win.codPacienteDTO || '');
        const nomePacAtual = String(win.nomePacienteDTO || '');
        const rawProt = sessionStorage.getItem('gsus_copia_protocolo');
        const tipoAtualNorm = isProtocoloDependente ? 'dependente' : 'servidor';

        if (codPacAtual) {
            localStorage.setItem(`gsus_tipo_protocolo_paciente_${codPacAtual}`, tipoAtualNorm);
        }

        const btnTrocarTipoProt = document.createElement('button');
        btnTrocarTipoProt.type = 'button';
        btnTrocarTipoProt.className = 'gsus-ctrl-prot';
        btnTrocarTipoProt.innerText = isProtocoloServidor
            ? '🔄 Dependente (363)'
        : '🔄 Servidor (364)';
        btnTrocarTipoProt.style.cssText = estiloBtnTopo('#8e44ad');
        btnTrocarTipoProt.onclick = () => {
            const novoTipo = isProtocoloServidor ? 'dependente' : 'servidor';
            if (codPacAtual) {
                localStorage.setItem(`gsus_tipo_protocolo_paciente_${codPacAtual}`, novoTipo);
            }
            if (rawProt) {
                try {
                    const obj = JSON.parse(rawProt);
                    obj.isDependente = (novoTipo === 'dependente');
                    sessionStorage.setItem('gsus_copia_protocolo', serializarJsonImune(obj));
                } catch (e) {}
            }
            const controleId = String(win.codControleAtendimentoDTO || codPacAtual || 'geral');
            sessionStorage.removeItem(`gsus_auto_prot_abriu_${controleId}`);
            if (typeof win.preencherFormularioPersonalizado === 'function') {
                win.preencherFormularioPersonalizado();
            } else {
                history.back();
            }
        };
        painel.appendChild(btnTrocarTipoProt);

        if (isProtocoloServidor) {
            const btnRecalcTempo = document.createElement('button');
            btnRecalcTempo.type = 'button';
            btnRecalcTempo.innerText = '🔄 Tempo Serviço';
            btnRecalcTempo.className = 'gsus-ctrl-prot';
            btnRecalcTempo.style.cssText = estiloBtnTopo('#5d6d7e');
            btnRecalcTempo.onclick = async () => {
                const res = await resolverTempoServicoServidor(codPacAtual, nomePacAtual, true);
                if (res) alert(`✅ Tempo de serviço atualizado: ${res.anos} anos (${res.origem})`);
            };
            painel.appendChild(btnRecalcTempo);
        }

        const salvarBackupProtocoloLocal = () => {
            if (!codPacAtual) return;
            const camposSalvos = {};
            document.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] tr').forEach(tr => {
                const tdLabel = tr.querySelector('td.form_label_left');
                if (!tdLabel) return;
                let labelNorm = normalizarTexto(tdLabel.textContent);
                if (!labelNorm || labelNorm === 'idade' || labelNorm === 'tempo de servico (em anos)' || labelNorm === 'texto complementar') return;
                if (labelNorm === 'fihos') labelNorm = 'filhos';
                if (labelNorm === 'qual comportamento suicida') labelNorm = 'comportamento suicida';

                let valor = '';
                const sel = tr.querySelector('select');
                if (sel && sel.value) {
                    valor = sel.options[sel.selectedIndex]?.textContent?.trim() || '';
                }
                const radioMarcado = tr.querySelector('input[type="radio"]:checked');
                if (!valor && radioMarcado) {
                    const tdRadio = radioMarcado.closest('td');
                    const tdTexto = tdRadio ? tdRadio.nextElementSibling : null;
                    if (tdTexto) valor = tdTexto.textContent.trim();
                }
                const inpText = tr.querySelector('input[type="text"], textarea');
                if (!valor && inpText && !inpText.id.startsWith('textoComplementar')) {
                    valor = inpText.value.trim();
                }

                let textoComp = '';
                const proxTr = tr.nextElementSibling;
                if (proxTr && proxTr.id && proxTr.id.startsWith('linhaTextoComplementar')) {
                    const taComp = proxTr.querySelector('textarea');
                    if (taComp) textoComp = taComp.value.trim();
                }

                if (valor) {
                    camposSalvos[labelNorm] = { valor, textoComp };
                }
            });

            if (Object.keys(camposSalvos).length > 0) {
                localStorage.setItem(`gsus_backup_campos_prot_${codPacAtual}`, serializarJsonImune({
                    codPaciente: codPacAtual,
                    isDependente: isProtocoloDependente,
                    campos: camposSalvos
                }));
            }
        };

        // Captura o clique em qualquer botão Salvar (inclusive adicionado via AJAX)
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('input[type="button"], input[type="submit"], button');
            if (!btn) return;
            const txtBtn = normalizarTexto(btn.value || btn.textContent || '');
            if (txtBtn === 'salvar' || txtBtn === 'salvar preenchimento') salvarBackupProtocoloLocal();
        }, true);

        let tentFormProt = 0;
        const waitCamposProt = setInterval(async () => {
            tentFormProt++;
            const linhasPerguntas = document.querySelectorAll('form[name="preencherFormularioPersonalizadoForm"] td.form_label_left');
            if (linhasPerguntas.length === 0) {
                if (tentFormProt > 50) clearInterval(waitCamposProt);
                return;
            }
            clearInterval(waitCamposProt);

            let dadosProtUsar = null;
            if (rawProt) {
                try {
                    const parsed = JSON.parse(rawProt);
                    if (!parsed.codPaciente || parsed.codPaciente === codPacAtual) {
                        dadosProtUsar = parsed;
                    }
                } catch (e) {}
            }

            if ((!dadosProtUsar || !dadosProtUsar.campos || Object.keys(dadosProtUsar.campos).length === 0) && codPacAtual) {
                try {
                    const backupLocal = JSON.parse(localStorage.getItem(`gsus_backup_campos_prot_${codPacAtual}`) || 'null');
                    if (backupLocal && backupLocal.campos) {
                        dadosProtUsar = {
                            ...(dadosProtUsar || {}),
                            campos: backupLocal.campos
                        };
                    }
                } catch (e) {}
            }

            // Se ainda não temos os campos (ex.: sessão entrou direto ou PDF não foi baixado antes), busca o último PDF de Psicologia deste paciente agora
            if ((!dadosProtUsar || !dadosProtUsar.campos || Object.keys(dadosProtUsar.campos).length === 0) && codPacAtual) {
                try {
                    const dtoParams = win.registrarAtendimentoDTO ? String(win.registrarAtendimentoDTO) : `&codPacienteDTO=${codPacAtual}`;
                    const formPesq = new URLSearchParams();
                    formPesq.append('tipoAdmissao', '1');
                    formPesq.append('codProcedimento', '');
                    formPesq.append('idProfissional', '');
                    formPesq.append('especialidadeProfissionalSaude', '');
                    formPesq.append('codCbo', '');
                    formPesq.append('codEas', '');
                    formPesq.append('codCid', '');
                    formPesq.append('dataInicial', '');
                    formPesq.append('dataFinal', '');

                    const respLista = await fetch(`/gsus-integrado/pesquisarProntuario.do?action=pesquisar&pesquisarProntuarioModal=${dtoParams}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                        body: formPesq.toString()
                    });
                    const htmlLista = await respLista.text();
                    const docLista = new DOMParser().parseFromString(htmlLista, 'text/html');
                    const cardsPsico = Array.from(docLista.querySelectorAll('.card_atendimento'))
                    .filter(c => (c.querySelector('.tag_procedimento')?.textContent || '').toUpperCase().includes('ATENDIMENTO EM PSICOLOGIA'))
                    .slice(0, 5);

                    for (const card of cardsPsico) {
                        let htmlCard = card.querySelector('.card_body')?.innerHTML || '';
                        if (!htmlCard.includes('pesquisa_prontuario_tabela_conteudo')) {
                            const onMouseDown = card.querySelector('.card_header')?.getAttribute('onmousedown') || '';
                            const mArgs = onMouseDown.match(/listarConteudoPesquisaProntuario\('([^']*)',\s*'([^']*)',\s*'([^']*)'/);
                            if (mArgs) {
                                const rItem = await fetch(`/gsus-integrado/pesquisarProntuario.do?action=listarConteudo&codAgendamentoPesquisaProntuario=${mArgs[1]}&codProntoAtendimentoPesquisaProntuario=${mArgs[2]}&codInternacaoPesquisaProntuario=${mArgs[3]}${dtoParams}`, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                                    body: 'tipoAdmissao=1'
                                });
                                htmlCard = await rItem.text();
                            }
                        }

                        const docCard = new DOMParser().parseFromString(htmlCard, 'text/html');
                        if (!textoPertenceAoProfissionalLogado((card.innerText || '') + ' ' + (docCard.body?.innerText || ''))) continue;

                        const linkPdf = Array.from(docCard.querySelectorAll('a[href*="emitirArquivoInfrassaude"]'))
                        .find(a => {
                            const t = normalizarTexto((a.textContent || '') + ' ' + (a.getAttribute('title') || ''));
                            return t.includes('relatorio especializado') || t.includes('ficha de atendimento obrigatoria');
                        }) || docCard.querySelector('a[href*="emitirArquivoInfrassaude"]');

                        if (linkPdf) {
                            const matchCod = (linkPdf.getAttribute('href') || '').match(/emitirArquivoInfrassaude\('(\d+)'\)/);
                            if (matchCod) {
                                const dadosPdf = await extrairDadosPdfProtocolo(matchCod[1], (linkPdf.getAttribute('title') || '') + ' ' + (linkPdf.textContent || ''));
                                if (dadosPdf && dadosPdf.campos && Object.keys(dadosPdf.campos).length > 0) {
                                    dadosProtUsar = dadosPdf;
                                    sessionStorage.setItem('gsus_copia_protocolo', serializarJsonImune(dadosPdf));
                                    break;
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.warn('Erro na busca direta do PDF do protocolo:', e);
                }
            }

            let qtd = 0;
            const dataNascPdf = dadosProtUsar?.dataNascimento || null;

            if (dadosProtUsar && dadosProtUsar.campos && Object.keys(dadosProtUsar.campos).length > 0) {
                qtd = preencherFormularioProtocoloComDados(dadosProtUsar);
            } else {
                const idadeReal = obterIdadeRealPaciente(dataNascPdf);
                if (idadeReal !== null) {
                    const idadeStr = idadeReal > 90 ? 'Mais de 90' : String(idadeReal);
                    if (preencherCampoUnicoProtocolo('idade', idadeStr)) qtd++;
                }
            }

            let infoTempo = '';
            if (isProtocoloServidor) {
                const badgeBusca = document.createElement('span');
                badgeBusca.className = 'gsus-ctrl-prot';
                badgeBusca.style.cssText = estiloBadgeTopo('#fef9e7', '#f1c40f', '#7d6608');
                badgeBusca.innerText = '⏳ Tempo...';
                painel.appendChild(badgeBusca);

                const resTempo = await resolverTempoServicoServidor(codPacAtual, nomePacAtual, false);
                badgeBusca.remove();
                if (resTempo) {
                    qtd++;
                    infoTempo = ` • ${resTempo.anos}a`;
                }
            }

            if (qtd > 0) {
                const badgeOk = document.createElement('span');
                badgeOk.className = 'gsus-ctrl-prot';
                badgeOk.style.cssText = estiloBadgeTopo('#e8f6ee', '#1b7a46', '#155d35');
                badgeOk.innerHTML = `✅ Prot. (${qtd})${infoTempo}`;
                painel.appendChild(badgeOk);
            }
        }, 250);

        return true;
    }

    if (!inicializarControlesFormularioProtocolo()) {
        const obsProtAjax = new MutationObserver(() => {
            if (inicializarControlesFormularioProtocolo()) {
                obsProtAjax.disconnect();
            }
        });
        obsProtAjax.observe(document.body, { childList: true, subtree: true });
    }

    // 7. Aviso de Permissão de Acesso ao Prontuário (quando aplicável)
    if (isTelaProntuarioNoAtendimento && (prontuarioExigePermissaoAtual || domAtualExigePermissaoAcesso())) {
        const badgePerm = document.createElement('span');
        badgePerm.style.cssText = estiloBadgeTopo('#fef9e7', '#f1c40f', '#7d6608');
        badgePerm.innerText = '🔒 Justifique abaixo';
        painel.appendChild(badgePerm);
    }

    // 8. Memória e auto-cópia na Avaliação (#queixa)
    if (document.getElementById('queixa')) {
        const codPaciente = String(win.codPacienteDTO || '');
        const chaveMemoria = codPaciente ? `gsus_memoria_paciente_${codPaciente}` : null;
        let colouDoProntuario = false;

        const copiaRaw = sessionStorage.getItem('gsus_copia_ultima_avaliacao');
        if (copiaRaw) {
            try {
                const copia = JSON.parse(copiaRaw);
                if (!copia.codPaciente || copia.codPaciente === codPaciente) {
                    sessionStorage.removeItem('gsus_copia_ultima_avaliacao');
                    if (copia.queixa) preencherCampo('queixa', copia.queixa);
                    if (copia.historiaMorbidaAtual) preencherCampo('historiaMorbidaAtual', copia.historiaMorbidaAtual);
                    if (copia.exameFisico) preencherCampo('exameFisico', copia.exameFisico);
                    if (copia.conduta) preencherCampo('conduta', copia.conduta);

                    const campoHma = document.getElementById('historiaMorbidaAtual');
                    if (campoHma) campoHma.focus();

                    const badgeCopia = document.createElement('span');
                    badgeCopia.style.cssText = estiloBadgeTopo('#e8f6ee', '#1b7a46', '#155d35');
                    badgeCopia.innerText = '✅ Copiado';
                    painel.appendChild(badgeCopia);
                    colouDoProntuario = true;
                }
            } catch (e) {}
        }

        if (!colouDoProntuario && chaveMemoria) {
            const salvoRaw = localStorage.getItem(chaveMemoria);
            if (salvoRaw) {
                try {
                    const dados = JSON.parse(salvoRaw);
                    CAMPOS_MEMORIA.forEach(id => {
                        const el = document.getElementById(id);
                        if (el && dados[id] !== undefined && (el.value === '' || id === 'grupoAtendimento')) {
                            preencherCampo(id, dados[id]);
                        }
                    });
                    const campoHma = document.getElementById('historiaMorbidaAtual');
                    if (campoHma) campoHma.focus();

                    const badgeMem = document.createElement('span');
                    badgeMem.style.cssText = estiloBadgeTopo('#e8f6ee', '#1b7a46', '#155d35');
                    badgeMem.innerText = `✅ Memória (${dados._dataSalvo || 'ant.'})`;
                    painel.appendChild(badgeMem);
                } catch (e) {}
            }
        }

        if (chaveMemoria) {
            const btnSalvar = document.getElementById('btnSalvar');
            if (btnSalvar) {
                btnSalvar.addEventListener('click', () => {
                    const dadosParaSalvar = { _dataSalvo: formatarDataBR(new Date()) };
                    CAMPOS_MEMORIA.forEach(id => {
                        const el = document.getElementById(id);
                        if (el) dadosParaSalvar[id] = el.value;
                    });
                    localStorage.setItem(chaveMemoria, serializarJsonImune(dadosParaSalvar));
                });
            }
        }
    }

    cab.appendChild(painel);
})();
