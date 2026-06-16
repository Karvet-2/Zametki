import { useEffect, useState } from 'react'

import { api } from '../api'

import type { AppData, ReminderPosition, VoiceTtsMode, VoiceTtsVoice } from '../types'

import type { StorageInfo } from '../vite-env.d'

import { MicrophoneCheck } from './MicrophoneCheck'
import { VoiceCommandsStatus } from './VoiceCommandsStatus'
import { speakFeedback } from '../voice/speakFeedback'



const REMINDER_POSITIONS: { value: ReminderPosition; label: string }[] = [

  { value: 'bottom-right', label: 'Справа внизу (по умолчанию)' },

  { value: 'bottom-left', label: 'Слева внизу' },

  { value: 'top-right', label: 'Справа вверху' },

  { value: 'top-left', label: 'Слева вверху' },

  { value: 'center', label: 'По центру экрана' },

]



interface Props {

  data: AppData

  onChange: (data: AppData) => void

}



export function SettingsTab({ data, onChange }: Props) {

  const settings = data.settings!

  const [storage, setStorage] = useState<StorageInfo | null>(null)

  const [message, setMessage] = useState<string | null>(null)



  useEffect(() => {

    void api.getStorageInfo().then((info) => setStorage(info ?? null))

  }, [])



  const updateSettings = (patch: Partial<typeof settings>) => {

    onChange({

      ...data,

      settings: { ...settings, ...patch },

    })

  }



  const preview = () => {

    api.previewReminder()

  }



  const previewQuest = () => {

    void api.previewQuestModal()

  }



  const openNearestQuest = () => {

    void api.openNearestQuest()

  }



  const handleExport = async () => {

    const result = await api.exportBackup()

    if (result.ok) {

      setMessage(

        result.filePath

          ? `Копия сохранена: ${result.filePath}`

          : 'Файл резервной копии загружен на компьютер'

      )

    }

  }



  const handleImport = async () => {

    const ok = window.confirm(

      'Заменить все текущие категории и события данными из выбранного файла? Текущее состояние перед заменой попадёт в автокопию.'

    )

    if (!ok) return

    const result = await api.importBackup()

    if (result.ok && 'data' in result) {

      onChange(result.data)

      setMessage('Данные восстановлены из файла')

      return

    }

    setMessage(

      result.error === 'invalid'

        ? 'Не удалось прочитать файл: неверный формат'

        : 'Импорт отменён или файл не выбран'

    )

  }



  const handleRestoreAuto = async () => {

    const ok = window.confirm(

      'Вернуть данные из последней автоматической копии (перед прошлым сохранением)?'

    )

    if (!ok) return

    const result = await api.restoreAutoBackup()

    if (result.ok && 'data' in result) {

      onChange(result.data)

      setMessage('Восстановлено из автокопии')

      return

    }

    setMessage('Автокопия не найдена — сохраните данные хотя бы один раз')

  }



  return (

    <div className="settings-page">

      <div className="settings-page-inner">

        <header className="settings-header">

          <h1>Настройки</h1>

          <p className="settings-lead">

            Напоминания, голос, резервные копии и боковая панель.

          </p>

        </header>



        <div className="settings-grid">

      <section className="settings-card">

        <h2>Запуск</h2>

        <label className="settings-check">

          <input

            type="checkbox"

            checked={settings.launchAtLogin}

            onChange={(e) => updateSettings({ launchAtLogin: e.target.checked })}

          />

          <span>Запускать Zametki при входе в Windows</span>

        </label>

        <p className="settings-hint">

          Работает в установленной или portable-версии (.exe). В режиме разработки

          (npm run dev) автозапуск не регистрируется.

        </p>

      </section>



      <section className="settings-card">

        <h2>Напоминания</h2>



        <label className="settings-check">

          <input

            type="checkbox"

            checked={settings.reminderSoundEnabled}

            onChange={(e) =>

              updateSettings({ reminderSoundEnabled: e.target.checked })

            }

          />

          <span>Звук при напоминании</span>

        </label>



        <div className="form-group">

          <label htmlFor="reminder-position">Позиция на экране</label>

          <select

            id="reminder-position"

            value={settings.reminderPosition}

            onChange={(e) =>

              updateSettings({

                reminderPosition: e.target.value as ReminderPosition,

              })

            }

          >

            {REMINDER_POSITIONS.map((p) => (

              <option key={p.value} value={p.value}>

                {p.label}

              </option>

            ))}

          </select>

        </div>



        <button type="button" className="btn btn-primary" onClick={preview}>

          Показать пример

        </button>

        <p className="settings-hint">

          Сохранение настроек происходит автоматически. Пример не помечает событие как

          показанное.

        </p>

      </section>



      <section className="settings-card">

        <h2>Голос и окно квеста</h2>

        <p className="settings-card-lead">

          Окно в стиле Solo Leveling поверх игры или рабочего стола. Скажите «открыть

          ближайшее событие» — откроется ближайшее предстоящее событие.

        </p>



        <label className="settings-check">

          <input

            type="checkbox"

            checked={settings.voiceCommandsEnabled === true}

            onChange={(e) =>

              updateSettings({ voiceCommandsEnabled: e.target.checked })

            }

          />

          <span>Голосовые команды (нужен микрофон)</span>

        </label>



        <div className="form-group">

          <label htmlFor="voice-tts-mode">Озвучка ответов</label>

          <select

            id="voice-tts-mode"

            value={settings.voiceTtsMode ?? 'neural'}

            onChange={(e) =>

              updateSettings({ voiceTtsMode: e.target.value as VoiceTtsMode })

            }

          >

            <option value="neural">Нейронный — живой голос Microsoft (нужен интернет)</option>

            <option value="system">Системный — Windows, офлайн</option>

            <option value="off">Только текст, без озвучки</option>

          </select>

        </div>



        {(settings.voiceTtsMode ?? 'neural') === 'neural' && (

          <div className="form-group">

            <label htmlFor="voice-tts-voice">Нейронный голос</label>

            <select

              id="voice-tts-voice"

              value={settings.voiceTtsVoice ?? 'svetlana'}

              onChange={(e) =>

                updateSettings({ voiceTtsVoice: e.target.value as VoiceTtsVoice })

              }

            >

              <option value="svetlana">Светлана (женский)</option>

              <option value="dmitry">Дмитрий (мужской)</option>

            </select>

          </div>

        )}



        <div className="settings-actions">

          <button

            type="button"

            className="btn"

            onClick={() =>

              void speakFeedback(

                '3 активных, ближайшее через 2 часа',

                settings.voiceTtsMode ?? 'neural'

              )

            }

          >

            Проверить голос

          </button>

        </div>



        <p className="settings-hint">

          Офлайн-распознавание (Vosk, без Google). Первый раз скачайте модель:{' '}

          <code>npm run voice:model</code>. Статус ниже; индикатор «Слушаю» — слева внизу экрана.

          «через сколько» и «сколько осталось» работают без открытого окна — по ближайшему событию.

          «открой три события» — несколько окон сразу (до 10). «закрой все» — закрыть все окна.

          «открыть событие», «следующее», «предыдущее», «закреплённое» — квесты.

          «статус», «через сколько» — озвучит ответ (нейронный голос в настройках выше).

          «отложить на час», «напомни позже» — перенос. «открыть приложение», «показать панель» —

          закрыть или завершить квест.

        </p>

        <VoiceCommandsStatus />

        <MicrophoneCheck />



        <p className="settings-hint">

          Окно квеста перетаскивайте за заголовок «QUEST INFO» — место запомнится. При первом

          открытии оно по центру экрана.

        </p>



        <div className="settings-actions">

          <button type="button" className="btn btn-primary" onClick={previewQuest}>

            Пример окна квеста

          </button>

          <button type="button" className="btn" onClick={openNearestQuest}>

            Ближайшее событие

          </button>

        </div>

      </section>



      <section className="settings-card">

        <h2>Боковая панель</h2>

        <p className="settings-card-lead">

          Узкая полоса справа на рабочем столе со списком предстоящих событий — можно не

          открывать основное окно.

        </p>

        <label className="settings-check">

          <input

            type="checkbox"

            checked={settings.sidePanelEnabled}

            onChange={(e) =>

              updateSettings({ sidePanelEnabled: e.target.checked })

            }

          />

          <span>Показывать панель справа на рабочем столе</span>

        </label>

        <p className="settings-hint">

          Справа по центру — полупрозрачная круглая кнопка (не на всю высоту экрана).

          Нажмите, чтобы развернуть список. Цифра на кнопке — число предстоящих событий.

        </p>

      </section>



      <section className="settings-card settings-card--wide">

        <h2>Данные и резервные копии</h2>

        <p className="settings-card-lead">

          События сохраняются автоматически. Перед каждым сохранением создаётся

          автокопия — так проще пережить сбой или ошибочное удаление.

        </p>

        {storage && (

          <p className="settings-data-path">

            Основной файл:

            <br />

            <code>{storage.dataFile}</code>

          </p>

        )}

        <div className="settings-actions">

          <button type="button" className="btn btn-primary" onClick={handleExport}>

            Сохранить копию на диск…

          </button>

          <button type="button" className="btn" onClick={handleImport}>

            Восстановить из файла…

          </button>

          <button

            type="button"

            className="btn"

            onClick={handleRestoreAuto}

            disabled={storage !== null && !storage.hasAutoBackup}

          >

            Из автокопии

          </button>

        </div>

        <p className="settings-hint">

          Рекомендуется раз в неделю нажимать «Сохранить копию» и положить файл на

          флешку, в облако или другой диск. Папка с датированными копиями:{' '}

          {storage ? <code>{storage.backupDir}</code> : '…'} (до 10 последних).

        </p>

        {message && <p className="settings-message">{message}</p>}

      </section>

        </div>

      </div>

    </div>

  )

}


