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
    assert [e.text for e in elements('.metric strong')] == ['10', '80%', '25%', '20%']
    preview = os.environ.get('AUDIT_PREVIEW')
    if preview:
        browser.save_screenshot(preview)
    for card, count in zip(elements('.metric'), [10, 8, 2, 2]):
        card.send_keys(Keys.ENTER)
        assert one('#drawer').is_displayed() and len(elements('#timeline h3')) == count
        assert browser.switch_to.active_element == one('#close')
        one('#close').send_keys(Keys.ESCAPE)
        assert browser.switch_to.active_element == card
    one('#cases section:nth-child(2) button').click()
    assert one('#heading').text == 'Two journeys, same phrase.'
    assert 'not a controlled test' in one('#comparison-note').text
    assert len(elements('.compare article')) == 2
    assert 'Matched touch for ticket #23' in one('#timeline').text
    assert '+30 min since previous event' in one('#timeline').text
    one('#close').click()
    target = one('#diagnostics td button')
    ActionChains(browser).move_to_element(target).perform()
    assert target.value_of_css_property('background-color') == 'rgba(240, 234, 252, 1)'
    target.click()
    assert 'Matched touch for ticket #21' in one('#timeline').text
    assert '+49 min since previous event' in one('#timeline').text
    one('#close').click()
    Select(one('#service')).select_by_visible_text('IT')
    assert 'No payroll journeys in this selection' in one('#cases').text
    assert not one('#cases section:nth-child(2) button').is_enabled()
    Select(one('#department')).select_by_visible_text('People')
    Select(one('#service')).select_by_visible_text('HR')
    assert one('#finding').text == 'No journeys match this selection.', one('#finding').text
    one('[type=reset]').click()
    wait.until(lambda _: elements('.metric strong')[0].text == '10')
    for width in [390, 720, 1024, 1440]:
        browser.set_window_size(width, 900)
        assert browser.execute_script('return document.documentElement.scrollWidth <= innerWidth'), width
        summary = one('details summary')
        summary.send_keys(Keys.ENTER)
        assert one('details p').is_displayed()
        for prop in ['font-family', 'font-size', 'line-height', 'color']:
            assert one('details p').value_of_css_property(prop) == one('.release p').value_of_css_property(prop), prop
        assert one('details p').value_of_css_property('color') == 'rgba(96, 95, 113, 1)'
        assert summary.value_of_css_property('outline-color') == 'rgba(101, 68, 190, 1)'
        assert summary.value_of_css_property('outline-style') == 'solid'
        assert one('footer a').value_of_css_property('color') == 'rgba(101, 68, 190, 1)'
        summary.send_keys(Keys.ENTER)
    browser.set_window_size(390,900)
    for text in ['Filed a ticket','30 min']:
        cell = browser.find_element(By.XPATH, f'//div[@id="log"]//td[text()="{text}"]')
        browser.execute_script("arguments[0].scrollIntoView({block:'center'})", cell)
        assert browser.execute_script("""
            const range=document.createRange();range.selectNodeContents(arguments[0]);
            const r=range.getBoundingClientRect();
            return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight;
        """,cell), text
    print('KPI counts, keyboard focus, diagnostics, hover, filters, reset, and four viewport widths passed.')
