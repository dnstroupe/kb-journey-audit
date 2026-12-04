"""Browser regression checks against the PostgreSQL reporting fixture."""
import os
from selenium import webdriver
from selenium.webdriver import ActionChains, Keys
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait

options = webdriver.ChromeOptions()
options.add_argument('--headless=new')
options.add_argument('--no-sandbox')
options.add_argument('--disable-dev-shm-usage')
with webdriver.Chrome(options=options) as browser:
    browser.set_window_size(1440, 1000)
    browser.get(os.environ.get('AUDIT_URL', 'http://127.0.0.1:8000/dashboard/'))
    def elements(selector):
        return browser.find_elements(By.CSS_SELECTOR, selector)
    def one(selector):
        return browser.find_element(By.CSS_SELECTOR, selector)
    wait = WebDriverWait(browser, 10)
    wait.until(lambda _: len(elements('.metric')) == 4)
    assert [e.text for e in elements('.metric strong')] == ['70%', '25%', '14%', '10']
    for card, count in zip(elements('.metric'), [7, 2, 2, 10]):
        card.send_keys(Keys.ENTER)
        assert one('#drawer').is_displayed() and len(elements('#timeline h3')) == count
        assert browser.switch_to.active_element == one('#close')
        one('#close').send_keys(Keys.ESCAPE)
        assert browser.switch_to.active_element == card
    for i in [0, 2, 1]:
        tab = elements('#tabs button')[i]
        tab.click()
        assert elements('#tabs button')[i].get_attribute('aria-pressed') == 'true'
        target = one('#diagnostics td button')
        ActionChains(browser).move_to_element(target).perform()
        assert target.value_of_css_property('background-color') == 'rgba(240, 234, 252, 1)'
        target.click()
        assert len(elements('#timeline h3')) >= 1
        one('#close').click()
    Select(one('#department')).select_by_visible_text('People')
    Select(one('#service')).select_by_visible_text('HR')
    assert one('#finding').text == 'No journeys match this selection.', one('#finding').text
    one('[type=reset]').click()
    wait.until(lambda _: elements('.metric strong')[-1].text == '10')
    for width in [390, 720, 1024, 1440]:
        browser.set_window_size(width, 900)
        assert browser.execute_script('return document.documentElement.scrollWidth <= innerWidth'), width
    print('KPI counts, keyboard focus, diagnostics, hover, filters, reset, and four viewport widths passed.')
