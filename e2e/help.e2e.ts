import { expect, test } from '@playwright/test'
import { openHome, watchErrors } from './helpers'

test('上手提示：第一次打开编辑器出现，看完或关掉后不再出现', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openHome(page)
  await page.locator('.h-card-name').first().click()
  const tips = page.getByRole('region', { name: '上手提示' })
  await expect(tips).toContainText('直接在纸上写')
  await tips.getByRole('button', { name: '下一条' }).click()
  await expect(tips).toContainText('悬停出现工具')
  await tips.getByRole('button', { name: '下一条' }).click()
  await expect(tips).toContainText('导出 PDF')
  await tips.getByRole('button', { name: '开始写吧' }).click()
  await expect(tips).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.e-paper .r-paper')).toBeVisible()
  await expect(tips).toHaveCount(0)
  expect(errors).toEqual([])
})

test('「?」打开快捷键面板；在文字里输入「?」不会打开', async ({ page }) => {
  await openHome(page)
  await page.locator('.h-card-name').first().click()
  await page
    .getByRole('region', { name: '上手提示' })
    .getByRole('button', { name: '不再显示提示' })
    .click()

  const name = page.locator('.e-paper .r-name')
  await name.click()
  await page.keyboard.press('End')
  await page.keyboard.type('?')
  await expect(name).toHaveText(/\?$/)
  await expect(page.getByRole('dialog', { name: '键盘快捷键' })).toBeHidden()

  await page.keyboard.press('Escape')
  await page.keyboard.press('Shift+Slash')
  const dialog = page.getByRole('dialog', { name: '键盘快捷键' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('导出 PDF')
  await expect(dialog).toContainText('与上一条合并')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  // 右下角的「?」按钮；从面板里可以重新看上手提示
  await page.getByRole('button', { name: '帮助与快捷键（?）' }).click()
  await dialog.getByRole('button', { name: '重新显示上手提示' }).click()
  await expect(page.getByRole('region', { name: '上手提示' })).toBeVisible()
})

test('悬停不改变版面；城市、链接、技术栈从条目菜单添加', async ({ page }) => {
  const errors = watchErrors(page)
  await openHome(page)
  await page.locator('.h-card-name').first().click()
  // 相对纸面的位置（悬停可能触发滚动）
  const tops = () =>
    page.locator('.e-paper').evaluate((paper) => {
      const top = paper.getBoundingClientRect().top
      return [...paper.querySelectorAll('.r-section')].map((x) =>
        Math.round(x.getBoundingClientRect().top - top)
      )
    })
  const before = await tops()
  // 鼠标从上到下扫过每一个条目，区块位置一直不变
  for (const el of await page
    .locator('.e-paper :is(.r-entry, .r-row, .r-textblock)')
    .all()) {
    await el.hover()
    expect(await tops()).toEqual(before)
  }

  const entry = page
    .locator('.e-paper .r-section[data-kind=experience] .r-entry')
    .nth(1)
  await expect(entry.locator('.r-links')).toBeHidden()
  await entry.hover()
  // 浮动工具栏与正文之间有一小段留白。分步越过，不能误切到上一条。
  const more = entry.getByRole('button', { name: '更多操作' })
  const rect = await more.boundingBox()
  if (!rect) throw new Error('条目工具栏没有显示')
  const x = rect.x + rect.width / 2
  await page.mouse.move(x, rect.y + rect.height + 9)
  await page.mouse.move(x, rect.y + rect.height / 2, { steps: 24 })
  await expect(more).toHaveCSS('pointer-events', 'auto')
  await entry.getByRole('button', { name: '更多操作' }).click()
  await page.getByRole('menuitem', { name: '链接' }).click()
  await expect(entry.locator('.r-links')).toBeFocused()
  await page.keyboard.type('github.com/demo')
  await page.keyboard.press('Escape')
  await expect(entry.locator('.r-links')).toHaveText('github.com/demo')

  // 打开又没写，失焦后再收起来
  await entry.hover()
  await entry.getByRole('button', { name: '更多操作' }).click()
  // 已经填了的字段不在菜单里（这一条已有城市）
  await expect(page.getByRole('menuitem', { name: '城市' })).toHaveCount(0)
  await page.getByRole('menuitem', { name: '技术栈 / 关键词' }).click()
  await expect(entry.locator('.r-tags')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(entry.locator('.r-tags')).toBeHidden()

  // 复制一份
  await entry.hover()
  await entry.getByRole('button', { name: '更多操作' }).click()
  await page.getByRole('menuitem', { name: '复制一份' }).click()
  await expect(
    page.locator('.e-paper .r-section[data-kind=experience] .r-entry .r-title')
  ).toHaveText(['星图科技', '云帆网络', '云帆网络'])
  expect(errors).toEqual([])
})
