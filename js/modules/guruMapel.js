import { getSession } from '../auth.js';
import { NAV_PERANGKAT } from '../config.js';
import { getState, list, setActiveMapelId } from '../store.js';
import { escapeHtml } from '../ui.js';
import { auditConstructiveAlignment, hitungProgres } from '../validators.js';

export default {
  id: 'guru-mapel',
  title: 'Mata Pelajaran',
  orientasi: 'portrait',
  emptyPreviewTitle: 'Mata Pelajaran',
  emptyPreviewText: 'Pilih mata pelajaran untuk membuka perangkat ajar dan pratinjau cetak.',

  render(container, { navigate }) {
    const ses = getSession();
    const state = getState();
    const mapels = list('mapel').filter((m) => m.status !== 'Arsip');

    const rows = mapels.map((m) => {
      const scopedState = { ...state, _ui: { ...(state._ui || {}), activeMapelId: m.id } };
      const progres = hitungProgres(scopedState);
      const done = NAV_PERANGKAT.filter((n) => progres[n.id] === 'selesai').length;
      const pct = NAV_PERANGKAT.length ? Math.round((done / NAV_PERANGKAT.length) * 100) : 0;
      const alignment = auditConstructiveAlignment(m.id, state);
      return { mapel: m, done, total: NAV_PERANGKAT.length, pct, alignment };
    });

    const totalJp = mapels.reduce((acc, m) => acc + (Number(m.jpPerMinggu) || 0), 0);

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Mata Pelajaran</h1>
          <p class="workspace-subtitle">Penugasan mengajar untuk <strong>${escapeHtml(ses?.nama || 'Guru')}</strong> (${escapeHtml(ses?.nip || ses?.username || '-')}).</p>
        </div>
        <div class="workspace-actions">
          <button type="button" class="btn btn-sm" id="gmGoPerangkat">Perangkat Ajar →</button>
        </div>
      </div>

      <div class="grid-3 mb-12">
        <div class="stat-box accent-blue">
          <div class="stat-label">Mata Pelajaran</div>
          <div class="stat-value">${mapels.length}</div>
          <div class="stat-note">Aktif semester ini</div>
        </div>
        <div class="stat-box accent-sky">
          <div class="stat-label">Beban Mengajar</div>
          <div class="stat-value">${totalJp} JP</div>
          <div class="stat-note">Per pekan</div>
        </div>
        <div class="stat-box accent-indigo">
          <div class="stat-label">Siap Cetak</div>
          <div class="stat-value">${rows.filter((r) => r.pct === 100).length} / ${rows.length}</div>
          <div class="stat-note">Kelengkapan 100%</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Daftar Penugasan</h3>
            <p class="card-subtitle">Hubungi administrator sekolah untuk mengubah penugasan mata pelajaran.</p>
          </div>
        </div>

        ${
          rows.length
            ? `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th style="width:115px">Kode</th>
                      <th style="min-width:250px">Mata Pelajaran</th>
                      <th style="width:130px">Fase / Kelas</th>
                      <th style="width:75px">JP</th>
                      <th style="width:180px">Kelengkapan</th>
                      <th class="text-right" style="width:135px">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows
                      .map(
                        ({ mapel, done, total, pct, alignment }) => `
                          <tr>
                            <td><strong>${escapeHtml(mapel.kodeMapel)}</strong></td>
                            <td>
                              <div><strong>${escapeHtml(mapel.namaMapel)}</strong></div>
                              <div class="muted" style="font-size:11.5px">${escapeHtml(mapel.kurikulum || 'Kurikulum Merdeka')}</div>
                            </td>
                            <td>Fase ${escapeHtml(mapel.fase)} · Kls ${escapeHtml(mapel.kelas)}</td>
                            <td>${escapeHtml(mapel.jpPerMinggu)} JP</td>
                            <td>
                              <div style="display:flex;align-items:center;gap:8px">
                                <div style="flex:1;height:6px;background:var(--border);border-radius:999px;overflow:hidden">
                                  <div style="height:100%;width:${Math.max(4, pct)}%;background:var(--primary)"></div>
                                </div>
                                <span style="font-size:11.5px;font-weight:600;white-space:nowrap">${done}/${total}</span>
                              </div>
                              <div class="muted" style="font-size:11px;margin-top:2px">Selaras: ${alignment?.score || 0}%</div>
                            </td>
                            <td class="text-right">
                              <div class="row-actions" style="justify-content:flex-end">
                                <button type="button" class="btn btn-soft btn-xs" data-gm-open="${escapeHtml(mapel.id)}">Buka →</button>
                              </div>
                            </td>
                          </tr>
                        `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
            : `
              <div class="empty-state">
                <h3>Belum Ada Mata Pelajaran</h3>
                <p>Hubungi administrator sekolah untuk menambahkan penugasan mata pelajaran.</p>
              </div>
            `
        }
      </div>
    `;

    container.querySelector('#gmGoPerangkat')?.addEventListener('click', () => navigate('guru-perangkat'));
    container.querySelectorAll('[data-gm-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveMapelId(btn.dataset.gmOpen);
        navigate('guru-perangkat');
      });
    });
  },

  renderDoc: null
};
