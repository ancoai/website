document.addEventListener('DOMContentLoaded', () => {
    const signinButton = document.getElementById('signin-button');
    const signinCard = document.getElementById('signin-card');
    if (signinButton && signinCard) {
        signinButton.addEventListener('click', async () => {
            signinButton.disabled = true;
            signinButton.textContent = '签到中...';
            const token = signinCard.dataset.token;
            const res = await fetch('/user/signin', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8'
                },
                body: new URLSearchParams({_token: token})
            });
            const resultBox = document.getElementById('signin-result');
            resultBox.classList.remove('hidden', 'alert-error', 'alert-success');
            try {
                const data = await res.json();
                if (data.status === 'success') {
                    resultBox.textContent = `签到成功，获得 ${data.reward} 积分，连续 ${data.streak} 天！ 当前积分 ${data.points}`;
                    resultBox.classList.add('alert', 'alert-success');
                } else if (data.status === 'already') {
                    resultBox.textContent = data.message || '今天已经签到了。';
                    resultBox.classList.add('alert', 'alert-success');
                } else {
                    resultBox.textContent = data.message || '签到失败';
                    resultBox.classList.add('alert', 'alert-error');
                }
            } catch (e) {
                resultBox.textContent = '网络异常，请稍后再试。';
                resultBox.classList.add('alert', 'alert-error');
            }
            signinButton.disabled = false;
            signinButton.textContent = '立即签到';
        });
    }
});
